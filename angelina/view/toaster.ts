"use strict";

import "adaptive-extender/web";
import { FastEngine, Random } from "adaptive-extender/web";
import { Progress, type Find } from "../models/progress.js";
import { Spring } from "../models/spring.js";
import { Grade, Trophy } from "../models/trophy.js";
import { FindEvent } from "./find-event.js";
import { type Garland } from "./garland.js";
import { Tone, type Sound } from "./sound.js";

const { abs, atan2, ceil, cos, exp, hypot, max, min, sin, sqrt, PI } = Math;
const random = Random.global;

//#region Flake
class Flake {
	#node: SVGElement;
	#x: number;
	#y: number;
	#speedX: number = 0;
	#speedY: number = 0;
	#turn: number = random.number(0, 360);
	#spin: number = random.number(-260, 260);
	#age: number = 0;
	#life: number = 1;
	size: number = 1;
	weight: number = 0;
	drag: number = 0;

	constructor(node: SVGElement, x: number, y: number) {
		this.#node = node;
		this.#x = x;
		this.#y = y;
	}

	throw(angle: number, speed: number, life: number): void {
		this.#speedX = cos(angle) * speed;
		this.#speedY = sin(angle) * speed;
		this.#life = life;
	}

	update(seconds: number): boolean {
		const slow = exp(-this.drag * seconds);
		this.#age += seconds;
		this.#speedX *= slow;
		this.#speedY = this.#speedY * slow + this.weight * seconds;
		this.#x += this.#speedX * seconds;
		this.#y += this.#speedY * seconds;
		this.#turn += this.#spin * seconds;
		const node = this.#node;
		const part = this.#age / this.#life;
		if (part >= 1) {
			node.remove();
			return false;
		}
		const size = this.size * min(1, (1 - part) * 2.4);
		node.setAttribute("transform", `translate(${this.#x.toFixed(1)} ${this.#y.toFixed(1)}) rotate(${this.#turn.toFixed(0)}) scale(${size.toFixed(3)})`);
		return true;
	}
}
//#endregion

//#region Panel
class Drift {
	#width: number;
	#phase: number;

	constructor(width: number, phase: number) {
		this.#width = width;
		this.#phase = phase;
	}

	#edge(x: number): number {
		const near = max(0, min(1, x / 13, (this.#width - x) / 13));
		return sqrt(near * (2 - near));
	}

	#top(x: number): number {
		const phase = this.#phase;
		return (1 - this.#edge(x)) * 7 - this.#edge(x) * (4.5 + 1.6 * sin(x * 0.043 + phase) + sin(x * 0.11 + phase * 2));
	}

	#bottom(x: number): number {
		const phase = this.#phase;
		return (1 - this.#edge(x)) * 7 + this.#edge(x) * (7 + 3.4 * sin(x * 0.075 + phase * 3) + 1.8 * sin(x * 0.19 + phase));
	}

	outline(from: number, to: number, depth: number): string {
		const steps = ceil((to - from) / 2);
		const upper: string[] = [];
		const lower: string[] = [];
		for (let index = 0; index <= steps; index++) {
			const x = from + (to - from) * index / steps;
			upper.push(`${x.toFixed(1)} ${this.#top(x).toFixed(1)}`);
			lower.push(`${x.toFixed(1)} ${(this.#bottom(x) + depth * this.#edge(x)).toFixed(1)}`);
		}
		return `M${upper.join("L")}L${lower.reverse().join("L")}Z`;
	}
}

class Panel {
	static #corner: number = 16;
	#gPanel: SVGGElement;
	#pathFold: SVGPathElement;
	#side: number;
	#hinge: DOMPoint = new DOMPoint();
	#open: Spring = new Spring(330, 20);

	constructor(gPanel: SVGGElement, side: number) {
		this.#gPanel = gPanel;
		this.#pathFold = gPanel.getElement(SVGPathElement, "path.fold");
		this.#side = side;
		this.update(0);
	}

	draw(box: DOMRect, drift: Drift): void {
		const corner = Panel.#corner;
		const { width, height } = box;
		const side = this.#side;
		const from = max(0, (side + 1) * width / 3 - 0.5);
		const to = min(width, (side + 2) * width / 3 + 0.5);
		const left = side < 0 ? corner : 0;
		const right = side > 0 ? corner : 0;
		const sheet = `M${from + left} 0H${to - right}Q${to} 0 ${to} ${right}V${height - right}Q${to} ${height} ${to - right} ${height}H${from + left}Q${from} ${height} ${from} ${height - left}V${left}Q${from} 0 ${from + left} 0Z`;
		const gPanel = this.#gPanel;
		gPanel.getElement(SVGPathElement, "path.sheet").setAttribute("d", sheet);
		gPanel.getElement(SVGPathElement, "path.rim").setAttribute("d", drift.outline(from, to, 2.4));
		gPanel.getElement(SVGPathElement, "path.snow").setAttribute("d", drift.outline(from, to, 0));
		this.#pathFold.setAttribute("d", sheet);
		this.#hinge = new DOMPoint(width / 2 + side * width / 6, height / 2);
	}

	turn(open: boolean): void {
		this.#open.target = Number(open);
	}

	settle(): void {
		const open = this.#open;
		open.target = 1;
		open.value = 1;
	}

	update(seconds: number): void {
		const open = this.#open;
		open.update(seconds);
		const size = max(0, open.value);
		const { x, y } = this.#hinge;
		const side = this.#side;
		const bend = side === 0 ? `rotate(${((1 - size) * 38).toFixed(2)}) scale(${size.toFixed(3)})` : `skewY(${((size - 1) * side * 16).toFixed(2)}) scale(${size.toFixed(3)} 1)`;
		const gPanel = this.#gPanel;
		gPanel.setAttribute("transform", `translate(${x} ${y}) ${bend} translate(${-x} ${-y})`);
		gPanel.setAttribute("opacity", size < 0.04 ? "0" : "1");
		this.#pathFold.setAttribute("opacity", max(0, min(0.5, (1 - size) * 0.6)).toFixed(3));
	}
}
//#endregion

//#region Card
interface Performance extends Generator<void, void, number> { }

class Card {
	static #grades: readonly Grade[] = Object.values(Grade);
	static #snow: readonly string[] = ["flake-snow", "flake-snow", "flake-shadow"];
	static #warm: readonly string[] = ["flake-warm", "flake-snow"];
	static #festive: readonly string[] = ["flake-warm", "flake-red", "flake-blue", "flake-pink", "flake-green"];
	static #sparks: readonly number[] = [0, 5, 13, 22];
	static #motion: MediaQueryList = matchMedia("(prefers-reduced-motion: reduce)");
	#find: Find;
	#buttonToast: HTMLButtonElement;
	#gRays: SVGGElement;
	#gBack: SVGGElement;
	#gMedal: SVGGElement;
	#gTrophy: SVGGElement;
	#gBall: SVGGElement;
	#gLumps: SVGGElement;
	#gFront: SVGGElement;
	#gSpark: SVGGElement;
	#left: Panel;
	#middle: Panel;
	#right: Panel;
	#box: DOMRect = new DOMRect();
	#seat: DOMPoint = new DOMPoint();
	#phase: number = random.number(0, 2 * PI);
	#title: Spring = new Spring(210, 17);
	#comment: Spring = new Spring(210, 17);
	#gift: Spring = new Spring(210, 17);
	#swing: Spring = new Spring(70, 3.4);
	#dip: Spring = new Spring(300, 11);
	#lean: Spring = new Spring(220, 9);
	#press: Spring = new Spring(360, 11);
	#hop: Spring = new Spring(260, 13);
	#tip: Spring = new Spring(190, 9);
	#aura: Spring = new Spring(120, 11);
	#grade: number;
	#age: number = 0;
	#height: number = 1;
	#leave: number = 0;
	#size: number = 0;
	#flakes: Flake[] = [];
	#skip: boolean = false;
	#play: Performance | null = null;
	#observer: ResizeObserver = new ResizeObserver(entries => this.#measure());

	constructor(buttonToast: HTMLButtonElement, find: Find) {
		const { title, comment } = Trophy.of(find);
		const grade = Trophy.grade(find);
		this.#find = find;
		this.#buttonToast = buttonToast;
		this.#grade = Card.#grades.indexOf(grade);
		buttonToast.classList.add(grade);
		buttonToast.getElement(HTMLElement, "strong").textContent = title;
		buttonToast.getElement(HTMLSpanElement, "span.comment").textContent = comment;
		buttonToast.getElement(HTMLSpanElement, "span.gift").hidden = Progress.gift(find) === null;
		this.#gRays = buttonToast.getElement(SVGGElement, "g.rays");
		this.#gBack = this.#part("back");
		this.#gMedal = this.#part("medal");
		this.#gTrophy = this.#part("trophy");
		this.#gBall = this.#part("ball");
		this.#gLumps = this.#part("lumps");
		this.#gFront = this.#part("front");
		this.#gSpark = this.#part("spark");
		this.#left = new Panel(this.#part("left"), -1);
		this.#middle = new Panel(this.#part("middle"), 0);
		this.#right = new Panel(this.#part("right"), 1);
		this.#observer.observe(buttonToast);
	}

	static #put(gPart: SVGGElement, point: DOMPoint, rest: string): void {
		gPart.setAttribute("transform", `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) ${rest}`);
	}

	static #hide(gPart: SVGGElement): void {
		gPart.setAttribute("transform", "scale(0)");
	}

	static *#wait(duration: number): Performance {
		for (let time = 0; time < duration;) time += yield;
	}

	get done(): boolean {
		return this.#play === null;
	}

	#part(name: string): SVGGElement {
		return this.#buttonToast.getElement(SVGGElement, `g[data-part="${name}"]`);
	}

	#measure(): void {
		const buttonToast = this.#buttonToast;
		const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = buttonToast;
		const box = new DOMRect(offsetLeft, offsetTop, offsetWidth, offsetHeight);
		const drift = new Drift(offsetWidth, this.#phase);
		this.#box = box;
		this.#seat = new DOMPoint(Number.parseFloat(getComputedStyle(buttonToast).paddingInlineStart) / 2 + 2, offsetHeight / 2 + 2);
		for (const panel of this.#panels) panel.draw(box, drift);
	}

	get #panels(): readonly Panel[] {
		return [this.#left, this.#middle, this.#right];
	}

	get #texts(): readonly Spring[] {
		return [this.#title, this.#comment, this.#gift];
	}

	get #center(): DOMPoint {
		const { width, height } = this.#box;
		return new DOMPoint(width / 2, height / 2);
	}

	perform(garland: Garland, sound: Sound): void {
		Card.#hide(this.#gBall);
		Card.#hide(this.#gSpark);
		this.#measure();
		this.#play = Card.#motion.matches ? this.#appear(garland, sound) : this.#act(garland, sound);
		this.update(0);
	}

	dismiss(): void {
		this.#skip = true;
	}

	update(seconds: number): void {
		const play = this.#play;
		if (play === null) return;
		if (play.next(seconds).done) {
			this.#play = null;
			this.#observer.disconnect();
		}
		this.#age += seconds;
		this.#flakes = this.#flakes.filter(flake => flake.update(seconds));
		for (const spring of [...this.#texts, this.#swing, this.#dip, this.#lean, this.#press, this.#hop, this.#tip, this.#aura]) spring.update(seconds);
		for (const panel of this.#panels) panel.update(seconds);
		this.#dress();
		this.#carry();
	}

	#dress(): void {
		const { style } = this.#buttonToast;
		const [title, comment, gift] = this.#texts;
		style.setProperty("--title", max(0, title.value).toFixed(3));
		style.setProperty("--comment", max(0, comment.value).toFixed(3));
		style.setProperty("--gift", max(0, gift.value).toFixed(3));
		style.setProperty("--swing", this.#swing.value.toFixed(2));
		style.setProperty("--dip", this.#dip.value.toFixed(2));
		style.setProperty("--lean", this.#lean.value.toFixed(3));
	}

	#carry(): void {
		const seat = this.#seat;
		const { x, y } = seat;
		const { width, height } = this.#box;
		const scale = x / 38;
		const leave = this.#leave;
		const press = this.#press.value;
		const size = this.#size * scale * (1 - leave * 0.25);
		const fall = this.#height;
		const across = x + (width / 2 - x) * leave;
		const down = y + (height / 2 - y) * leave - sin(leave * PI) * 34 - fall * 96 + this.#hop.value + 19 * scale;
		const tip = this.#tip.value - fall * 24 + leave * 360;
		Card.#put(this.#gTrophy, new DOMPoint(across, down), `rotate(${tip.toFixed(2)} 0 ${-19 * size}) scale(${(size * (1 + press) * 38 / 512).toFixed(4)} ${(size * (1 - press) * 38 / 512).toFixed(4)}) translate(-256 -512)`);
		Card.#put(this.#gMedal, seat, `scale(${((1 + press * 0.25) * scale).toFixed(3)})`);
		const aura = max(0, this.#aura.value) * (0.7 + this.#grade * 0.12);
		Card.#put(this.#gRays, seat, `rotate(${(this.#age * 14).toFixed(2)}) scale(${aura.toFixed(3)})`);
	}

	#spawn(layer: SVGGElement, point: DOMPoint, names: readonly string[]): Flake {
		const snow = names === Card.#snow;
		const node = document.createElementNS("http://www.w3.org/2000/svg", snow ? "circle" : "use");
		node.classList.add(random.item(names));
		if (snow) node.setAttribute("r", "10");
		else node.setAttribute("href", "#spark");
		layer.append(node);
		const flake = new Flake(node, point.x, point.y);
		this.#flakes.push(flake);
		return flake;
	}

	#scatter(point: DOMPoint, count: number, names: readonly string[]): void {
		const snow = names === Card.#snow;
		const layer = this.#gFront;
		for (let index = 0; index < count; index++) {
			const flake = this.#spawn(layer, point, names);
			const angle = snow ? 2 * PI * (index + random.number(0, 0.8)) / count : random.number(-PI * 0.95, -PI * 0.05);
			flake.size = snow ? random.number(0.18, 0.85) : random.number(0.45, 1.05);
			flake.weight = snow ? 760 : 240;
			flake.drag = snow ? 1.4 : 2.1;
			flake.throw(angle, snow ? random.number(50, 340) : random.number(130, 340), snow ? random.number(0.4, 0.75) : random.number(0.8, 1.5));
		}
	}

	#trail(point: DOMPoint, names: readonly string[]): void {
		const flake = this.#spawn(this.#gBack, new DOMPoint(point.x + random.number(-3, 3), point.y + random.number(-3, 3)), names);
		flake.size = random.number(0.25, 0.6);
		flake.weight = 90;
		flake.throw(random.number(0, 2 * PI), 14, random.number(0.3, 0.6));
	}

	#puff(point: DOMPoint): void {
		const flake = this.#spawn(this.#gBack, point, Card.#snow);
		flake.size = random.number(0.12, 0.34);
		flake.weight = 420;
		flake.throw(random.number(-PI, 0), random.number(20, 90), random.number(0.25, 0.5));
	}

	*#act(garland: Garland, sound: Sound): Performance {
		sound.play(Tone.slide, 1.4);
		yield* this.#roll(random.boolean() ? 1 : -1);
		this.#scatter(this.#center, 18, Card.#snow);
		Card.#hide(this.#gBall);
		sound.play(Tone.splat);
		yield* this.#unfold(sound);
		yield* this.#land(sound);
		yield* this.#celebrate(sound);
		yield* this.#fold(sound);
		yield* this.#fly(garland, sound);
		yield* Card.#wait(0.35);
	}

	*#appear(garland: Garland, sound: Sound): Performance {
		const buttonToast = this.#buttonToast;
		for (const panel of this.#panels) panel.settle();
		for (const text of this.#texts) {
			text.target = 1;
			text.value = 1;
		}
		this.#size = 1;
		this.#height = 0;
		buttonToast.classList.add("quiet", "open");
		buttonToast.style.setProperty("--show", "0");
		yield* Card.#wait(0.05);
		buttonToast.style.setProperty("--show", "1");
		sound.play(Tone.trophy, this.#grade + 1);
		garland.light(this.#find);
		yield* this.#hold(4);
		buttonToast.style.setProperty("--show", "0");
		yield* Card.#wait(0.35);
	}

	*#roll(side: number): Performance {
		const { x: left, width } = this.#box;
		const { x, y } = this.#center;
		const reach = (left + width / 2 + 34) * side;
		const press = this.#press;
		for (let time = 0; time < 0.62; time += yield) {
			const part = time / 0.62;
			const rest = (1 - part) ** 2;
			const size = 0.8 + part * 1.1;
			const hop = 34 * abs(sin(part * PI * 2.5)) * (1 - part) ** 1.3;
			const point = new DOMPoint(x - reach * rest, y + 19 - size * 10 - hop);
			Card.#put(this.#gBall, point, `scale(${size.toFixed(3)})`);
			this.#gLumps.setAttribute("transform", `rotate(${(-reach * rest / size * 5.7).toFixed(1)})`);
			if (hop < 6 && rest > 0.02) this.#puff(new DOMPoint(point.x, y + 17));
		}
		press.push(9);
		for (let time = 0; time < 0.2; time += yield) {
			const { value } = press;
			const size = 1.9 + (time / 0.2) ** 2 * 0.8;
			Card.#put(this.#gBall, new DOMPoint(x, y + 19), `scale(${(size * (1 + value)).toFixed(3)} ${(size * (1 - value)).toFixed(3)}) translate(0 -10)`);
		}
	}

	*#unfold(sound: Sound): Performance {
		this.#middle.turn(true);
		yield* Card.#wait(0.11);
		sound.play(Tone.cloth);
		this.#left.turn(true);
		yield* Card.#wait(0.09);
		this.#right.turn(true);
		this.#buttonToast.classList.add("open");
		yield* Card.#wait(0.1);
		this.#title.target = 1;
	}

	*#land(sound: Sound): Performance {
		this.#size = 1;
		for (let time = 0; time < 0.28; time += yield) {
			this.#height = 1 - (time / 0.28) ** 2;
			if (time > 0.1) this.#comment.target = 1;
		}
		this.#height = 0;
		this.#press.value = 0;
		this.#press.push(8);
		this.#hop.push(-210);
		this.#tip.push(random.boolean() ? 190 : -190);
		this.#dip.push(130);
		this.#lean.push(-26);
		sound.play(Tone.trophy, this.#grade + 1);
		const { x, y } = this.#seat;
		this.#scatter(new DOMPoint(x, 4), 5, Card.#snow);
		this.#gift.target = 1;
		this.#swing.push(260);
		const grade = this.#grade;
		const festive = grade === Card.#grades.length - 1;
		this.#scatter(new DOMPoint(x, y), Card.#sparks[grade], festive ? Card.#festive : Card.#warm);
		if (grade > 1) this.#aura.target = 1;
	}

	*#celebrate(sound: Sound): Performance {
		yield* Card.#wait(0.4);
		const { style } = this.#buttonToast;
		for (let time = 0; time < 0.5; time += yield) style.setProperty("--shine", (time / 0.5 * 1120 - 560).toFixed(0));
		style.setProperty("--shine", "560");
		if (this.#grade < Card.#grades.length - 1) return yield* this.#hold(3.1);
		const { width, height } = this.#box;
		for (const place of [0.95, 0.5, 0.75]) {
			this.#scatter(new DOMPoint(width * place, height * 0.3), 12, Card.#festive);
			sound.play(Tone.sparkle, 0.8 + place / 2);
			yield* this.#hold(0.35);
		}
		yield* this.#hold(3);
	}

	*#hold(duration: number): Performance {
		for (let time = 0; time < duration && !this.#skip;) {
			const seconds = yield;
			if (!this.#buttonToast.matches(":focus-visible")) time += seconds;
		}
	}

	*#fold(sound: Sound): Performance {
		this.#buttonToast.classList.remove("open");
		for (const text of this.#texts) text.target = 0;
		this.#aura.target = 0;
		this.#press.push(7);
		yield* Card.#wait(0.13);
		sound.play(Tone.cloth, 1.2);
		this.#right.turn(false);
		for (let time = 0; time < 0.36; time += yield) {
			const part = time / 0.36;
			this.#leave = part * part * (3 - 2 * part);
			if (part > 0.35) this.#left.turn(false);
		}
		this.#leave = 1;
		this.#middle.turn(false);
		const point = this.#center;
		for (let time = 0; time < 0.2; time += yield) {
			const part = time / 0.2;
			this.#size = 1 + 0.35 * sin(part * PI) - part;
			Card.#put(this.#gSpark, point, `scale(${(part * 1.2).toFixed(3)})`);
		}
		this.#size = 0;
	}

	*#fly(garland: Garland, sound: Sound): Performance {
		const { x: left, y: top } = this.#box;
		const start = this.#center;
		const place = garland.place(this.#find);
		const finish = new DOMPoint(place.x - left, place.y - top);
		const middle = new DOMPoint(start.x + (start.x - finish.x) * 0.35 + 24, start.y + 58);
		const names = this.#grade === Card.#grades.length - 1 ? Card.#festive : Card.#warm;
		sound.play(Tone.sparkle);
		let last = start;
		for (let time = 0; time < 0.66; time += yield) {
			const part = (time / 0.66) ** 1.5;
			const rest = 1 - part;
			const x = rest * rest * start.x + 2 * rest * part * middle.x + part * part * finish.x;
			const y = rest * rest * start.y + 2 * rest * part * middle.y + part * part * finish.y;
			const speed = hypot(x - last.x, y - last.y);
			const angle = atan2(y - last.y, x - last.x) * 180 / PI;
			const stretch = min(0.5, speed / 26);
			last = new DOMPoint(x, y);
			Card.#put(this.#gSpark, last, `rotate(${angle.toFixed(1)}) scale(${(1.2 - part * 0.4 + stretch).toFixed(3)} ${(1.2 - part * 0.4 - stretch * 0.6).toFixed(3)})`);
			this.#trail(last, names);
		}
		Card.#hide(this.#gSpark);
		garland.light(this.#find);
		sound.play(Tone.click, 1.6);
		this.#scatter(finish, 4 + this.#grade * 2, names);
	}
}
//#endregion

//#region Toaster
interface ToasterEventMap {
	"find": FindEvent;
	"rest": Event;
}

export class Toaster extends EventTarget {
	static #crowd: number = 2;
	#queue: Find[] = [];
	#card: Card | null = null;
	#engine: FastEngine = new FastEngine();

	constructor(divToasts: HTMLElement, garland: Garland, sound: Sound) {
		super();
		divToasts.showPopover();
		const templateToast = divToasts.getElement(HTMLTemplateElement, "template");
		const engine = this.#engine;
		engine.addEventListener("trigger", (event) => {
			const pace = this.#queue.length > Toaster.#crowd ? 1.9 : 1;
			this.#update(min(0.05, engine.delta) * pace);
		});
		this.addEventListener("next", (event) => {
			const find = this.#queue.shift();
			divToasts.replaceChildren(templateToast);
			engine.launched = find !== undefined;
			if (find === undefined) {
				this.dispatchEvent(new Event("rest"));
				return;
			}
			if (document.querySelector("dialog:modal") !== null) {
				divToasts.hidePopover();
				divToasts.showPopover();
			}
			const buttonToast = document.importNode(templateToast.content, true).getElement(HTMLButtonElement, "button.toast");
			divToasts.append(buttonToast);
			const card = new Card(buttonToast, find);
			this.#card = card;
			card.perform(garland, sound);
			buttonToast.addEventListener("click", (event) => {
				card.dismiss();
				this.dispatchEvent(new FindEvent(find));
			});
		});
	}

	addEventListener<K extends keyof ToasterEventMap>(type: K, listener: (this: Toaster, event: ToasterEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	get busy(): boolean {
		return this.#card !== null;
	}

	show(find: Find): void {
		this.#queue.push(find);
		if (this.#card === null) this.#next();
	}

	#next(): void {
		this.#card = null;
		this.dispatchEvent(new Event("next"));
	}

	#update(seconds: number): void {
		const card = this.#card;
		if (card === null) return;
		card.update(seconds);
		if (card.done) this.#next();
	}
}
//#endregion
