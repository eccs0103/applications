"use strict";

import "adaptive-extender/web";
import { FastEngine, Random } from "adaptive-extender/web";
import { MergeBox } from "../models/merge-box.js";
import { Tactic } from "../models/tactic.js";
import { Find, type Progress } from "../models/progress.js";
import { Spring } from "../models/spring.js";
import { FindEvent } from "./find-event.js";
import { MergeCat } from "./merge-cat.js";
import { MergeSparks } from "./merge-sparks.js";
import { MergeStar } from "./merge-star.js";
import { Toy, ToyMood } from "./merge-toy.js";
import { MergeWorld } from "./merge-world.js";
import { type Sound, Tone } from "./sound.js";

const { abs, atan2, cos, exp, hypot, max, min, PI, sign, sin, sqrt } = Math;
const random = Random.global;

//#region Fusion
class Fusion {
	static #time: number = 0.13;
	#first: Toy;
	#second: Toy;
	#angle: number;
	#gap: number;
	#clock: number = 0;

	constructor(first: Toy, second: Toy) {
		this.#first = first;
		this.#second = second;
		this.#angle = atan2(second.y - first.y, second.x - first.x);
		this.#gap = hypot(second.x - first.x, second.y - first.y);
	}

	get tier(): number {
		return this.#first.tier;
	}

	get colors(): readonly string[] {
		return this.#first.colors;
	}

	get point(): DOMPoint {
		const first = this.#first;
		const second = this.#second;
		return new DOMPoint((first.x + second.x) / 2, (first.y + second.y) / 2);
	}

	update(seconds: number): boolean {
		const first = this.#first;
		const second = this.#second;
		const { point } = this;
		const clock = this.#clock + seconds;
		this.#clock = clock;
		const part = min(1, clock / Fusion.#time);
		const angle = this.#angle;
		const reach = this.#gap / 2 * (1 - 0.62 * part * part);
		for (const [toy, side] of [[first, -1], [second, 1]] as const) {
			toy.place(point.x + cos(angle) * reach * side, point.y + sin(angle) * reach * side, toy.body.angle);
			toy.press(side < 0 ? angle : angle + PI, 0.26 * part);
			toy.cheer(0.2);
			toy.update(seconds, point);
		}
		if (part < 1) return true;
		first.remove();
		second.remove();
		return false;
	}
}
//#endregion

//#region Loot
class Loot {
	#toy: Toy;
	#speedX: number;
	#speedY: number = random.number(-520, -330);
	#wait: number;
	#pull: number;

	constructor(toy: Toy, index: number, x: number) {
		this.#toy = toy;
		this.#speedX = sign(toy.x - x) * random.number(60, 220);
		this.#wait = 0.34 + index * 0.055;
		this.#pull = max(6, 19 - index * 0.9);
	}

	update(seconds: number, slot: DOMPoint, gLayer: SVGGElement): void {
		const speedX = this.#speedX;
		const toy = this.#toy;
		const wait = this.#wait - seconds;
		this.#wait = wait;
		toy.host(gLayer);
		toy.mood = wait > 0 ? ToyMood.scared : ToyMood.glad;
		const angle = toy.body.angle;
		if (wait > 0) {
			this.#speedY += 1500 * seconds;
			toy.place((toy.x + speedX * seconds).clamp(toy.radius, MergeBox.width - toy.radius), toy.y + this.#speedY * seconds, angle + speedX * 0.02 * seconds);
		} else {
			const mix = 1 - exp(-this.#pull * seconds);
			toy.place(toy.x + (slot.x - toy.x) * mix, toy.y + (slot.y - toy.y) * mix, angle * (1 - mix));
		}
		toy.update(seconds, slot);
	}

	remove(): void {
		this.#toy.remove();
	}
}
//#endregion

//#region Merge game
interface MergeGameEventMap {
	"find": FindEvent;
	"toys": Event;
}

export class MergeGame extends EventTarget {
	static #height: number = -64;
	static #tones: readonly Tone[] = Object.freeze([Tone.sparkle, Tone.click, Tone.jingle, Tone.cloth, Tone.crunch, Tone.pop, Tone.glass, Tone.knock, Tone.chirp, Tone.glass]);
	#dialogMerge: HTMLDialogElement;
	#svgToybox: SVGSVGElement;
	#gAlarm: SVGGElement;
	#gGuide: SVGGElement;
	#pathDots: SVGPathElement;
	#circleSpot: SVGCircleElement;
	#sound: Sound;
	#progress: Progress;
	#box: MergeBox;
	#cat: MergeCat;
	#sparks: MergeSparks;
	#world: MergeWorld = new MergeWorld();
	#engine: FastEngine = new FastEngine();
	#held: Toy | null = null;
	#falling: Toy | null = null;
	#star: MergeStar | null = null;
	#fusions: Fusion[] = [];
	#loot: Loot[] = [];
	#aim: number = MergeBox.width / 2;
	#steer: number = 0;
	#pressed: boolean = false;
	#wish: boolean = false;
	#swingX: Spring = new Spring(900, 44);
	#swingY: Spring = new Spring(900, 44);
	#quiet: number = 0;
	#clock: number = 0;

	constructor(dialogMerge: HTMLDialogElement, sound: Sound, progress: Progress) {
		super();
		const svgToybox = dialogMerge.getElement(SVGSVGElement, "svg#toybox");
		const world = this.#world;
		const cat = new MergeCat(svgToybox);
		const engine = this.#engine;
		this.#dialogMerge = dialogMerge;
		this.#svgToybox = svgToybox;
		this.#gAlarm = this.#part("alarm");
		this.#gGuide = this.#part("guide");
		this.#pathDots = svgToybox.getElement(SVGPathElement, `[data-part="dots"]`);
		this.#circleSpot = svgToybox.getElement(SVGCircleElement, `[data-part="spot"]`);
		this.#sound = sound;
		this.#progress = progress;
		this.#box = new MergeBox(random, progress.toys);
		this.#cat = cat;
		this.#sparks = new MergeSparks(this.#part("sparks"));

		engine.addEventListener("trigger", event => this.#tick(min(engine.delta, 1 / 15)));
		world.addEventListener("meet", event => this.#join(event.first, event.second));
		world.addEventListener("hit", event => this.#hit(event.toy, event.speed));
		cat.addEventListener("grab", event => this.#grab());
		cat.addEventListener("land", event => this.#scatter());
		cat.addEventListener("caught", event => sound.play(Tone.meow));
		cat.addEventListener("leave", event => sound.play(Tone.toss, 0.8));
		cat.addEventListener("back", event => this.#forget());
		cat.addEventListener("gulp", event => sound.play(Tone.pop, 0.6));

		dialogMerge.addEventListener("close", event => this.#rest());
		dialogMerge.getElement(HTMLButtonElement, "button.close").addEventListener("click", event => dialogMerge.close());
		dialogMerge.addEventListener("pointerdown", event => this.#press(event));
		dialogMerge.addEventListener("pointermove", event => this.#move(event));
		dialogMerge.addEventListener("pointerup", event => this.#release(event));
		dialogMerge.addEventListener("pointercancel", event => this.#pressed = false);
		dialogMerge.addEventListener("keydown", event => this.#key(event));
		dialogMerge.addEventListener("keyup", (event) => {
			if (event.key === "ArrowLeft" || event.key === "ArrowRight") this.#steer = 0;
		});
		this.#show();
		cat.fetch();
	}

	addEventListener<K extends keyof MergeGameEventMap>(type: K, listener: (this: MergeGame, event: MergeGameEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	open(): void {
		const dialogMerge = this.#dialogMerge;
		if (dialogMerge.open) return;
		dialogMerge.showModal();
		this.#engine.launched = true;
	}

	get advice(): DOMPoint | null {
		const held = this.#held;
		const matrix = this.#svgToybox.getScreenCTM();
		if (held === null || matrix === null || this.#wish || this.#cat.raids || this.#star !== null) return null;
		const { tier } = held;
		return new DOMPoint(new Tactic(this.#world.toys).place(tier), MergeGame.#height).matrixTransform(matrix);
	}

	#rest(): void {
		this.#engine.launched = false;
		this.#steer = 0;
		this.#pressed = false;
		this.#wish = false;
	}

	#part(name: string): SVGGElement {
		return this.#svgToybox.getElement(SVGGElement, `[data-part="${name}"]`);
	}

	#create(tier: number, name: string): Toy {
		return new Toy(this.#dialogMerge.getElement(SVGSymbolElement, `symbol#toy-${tier}`), this.#part(name), tier);
	}

	#point(event: PointerEvent): number {
		const matrix = ReferenceError.suppress(this.#svgToybox.getScreenCTM(), "The toy box is not visible");
		const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
		return MergeBox.fit(x, this.#box.held);
	}

	#press(event: PointerEvent): void {
		const { target } = event;
		if (!(target instanceof Element) || target.closest("button") !== null) return;
		if (target.closest(`[data-part="cat"]`) !== null) {
			this.#cat.boop();
			this.#sound.play(Tone.purr);
			return;
		}
		this.#dialogMerge.setPointerCapture(event.pointerId);
		this.#pressed = true;
		this.#aim = this.#point(event);
	}

	#move(event: PointerEvent): void {
		if (this.#wish || !this.#pressed && event.pointerType !== "mouse") return;
		this.#aim = this.#point(event);
	}

	#release(event: PointerEvent): void {
		if (!this.#pressed) return;
		this.#pressed = false;
		this.#aim = this.#point(event);
		this.#ask();
	}

	#key(event: KeyboardEvent): void {
		const { key, target } = event;
		switch (key) {
		case "ArrowLeft":
			this.#steer = -1;
			break;
		case "ArrowRight":
			this.#steer = 1;
			break;
		case " ":
		case "Enter":
			if (event.repeat || target instanceof HTMLButtonElement) return;
			this.#ask();
			break;
		default: return;
		}
		event.preventDefault();
	}

	#ask(): void {
		const cat = this.#cat;
		if (cat.raids) return;
		cat.hold();
		this.#wish = true;
	}

	#grab(): void {
		const { held: tier } = this.#box;
		const cat = this.#cat;
		const toy = this.#create(tier, "held");
		const swingX = this.#swingX;
		const swingY = this.#swingY;
		swingX.value = cat.handX;
		swingY.value = cat.handY + toy.radius;
		this.#held = toy;
		this.#aim = MergeBox.fit(this.#aim, tier);
	}

	#drop(toy: Toy): void {
		const box = this.#box;
		toy.place(MergeBox.fit(this.#aim, toy.tier) + random.number(-0.4, 0.4), toy.y, toy.body.angle);
		toy.host(this.#part("toys"));
		toy.age = 0;
		this.#world.add(toy);
		this.#held = null;
		this.#falling = toy;
		this.#wish = false;
		box.take();
		this.#cat.fetch();
		this.#sound.play(Tone.toss, 1.5);
		this.#note();
		this.#show();
	}

	#hit(toy: Toy, speed: number): void {
		if (toy === this.#falling) this.#falling = null;
		if (speed < 4 || this.#quiet > 0) return;
		this.#quiet = 0.08;
		const { tier } = toy;
		this.#sound.play(MergeGame.#tones[tier - 1], 1.5 - tier * 0.07);
	}

	#join(first: Toy, second: Toy): void {
		const world = this.#world;
		world.remove(first);
		world.remove(second);
		if (this.#falling === first || this.#falling === second) this.#falling = null;
		this.#fusions.push(new Fusion(first, second));
	}

	#fuse(fusion: Fusion): void {
		const box = this.#box;
		const tier = box.merge(fusion.tier);
		const { chain } = box;
		const { point } = fusion;
		const radius = MergeBox.radius(tier);
		this.#sparks.burst(point, radius, fusion.colors);
		this.#sound.play(Tone.merge, 2 ** (min(chain, 12) / 6) * (1.2 - tier * 0.055));
		this.#shove(point, radius);
		this.dispatchEvent(new FindEvent(Find.merge));
		const toy = this.#create(tier, tier < MergeBox.star ? "toys" : "star");
		toy.place(MergeBox.fit(point.x, tier), min(point.y, MergeBox.height - radius), 0);
		toy.cheer(1);
		if (tier < MergeBox.star) {
			toy.sprout();
			toy.push(0, -1.2);
			this.#world.add(toy);
			if (chain === 3 || chain > 4) this.#cat.clap();
		} else this.#celebrate(toy);
		this.#note();
	}

	#shove(point: DOMPoint, radius: number): void {
		for (const toy of this.#world.toys) {
			const x = toy.x - point.x;
			const y = toy.y - point.y;
			const length = max(1, hypot(x, y));
			const gap = length - toy.radius - radius;
			if (gap > 34) continue;
			const force = 2.2 * (1 - max(0, gap) / 34);
			toy.push(x / length * force, y / length * force - 0.4);
			toy.strike(atan2(-y, -x), force * 3);
			toy.cheer(0.7);
		}
	}

	#celebrate(toy: Toy): void {
		toy.sprout();
		this.#star = new MergeStar(toy, this.#part("shine"), this.#sparks);
		this.#cat.cheer();
		this.#sound.play(Tone.finale);
		for (const other of this.#world.toys) {
			other.push(random.number(-1, 1), random.number(-7, -4));
			other.cheer(2.6);
		}
		this.dispatchEvent(new FindEvent(Find.giant));
	}

	#scatter(): void {
		const world = this.#world;
		const cat = this.#cat;
		const { toys } = world;
		const limit = MergeBox.snack(toys.map(toy => toy.tier));
		const loot = toys.filter(toy => toy.tier <= limit).toSorted((first, second) => second.tier - first.tier);
		for (const toy of toys) {
			const x = toy.x - cat.x;
			const force = max(0.25, 1 - hypot(x, toy.y - cat.y) / 420);
			toy.push(sign(x) * force * 3.5, -8 * force);
			toy.strike(-PI / 2, force * 14);
		}
		for (const toy of loot) world.remove(toy);
		this.#loot = loot.map((toy, index) => new Loot(toy, index, cat.x));
		this.#sparks.scatter(new DOMPoint(cat.x, cat.y + 70), 46, ["#fff", "#cddaf0"]);
		this.#sound.play(Tone.crunch, 0.7);
	}

	#forget(): void {
		for (const loot of this.#loot.splice(0)) loot.remove();
		if (this.#held === null) this.#cat.fetch();
	}

	#note(): void {
		const { best } = this.#box;
		const progress = this.#progress;
		if (best <= progress.toys) return;
		progress.toys = best;
		if (best > 1) this.#sound.play(Tone.sparkle, 1 + best * 0.05);
		this.#shelve();
		this.dispatchEvent(new Event("toys"));
	}

	#shelve(): void {
		const { toys } = this.#progress;
		const dialogMerge = this.#dialogMerge;
		for (const [index, liToy] of dialogMerge.getElements(HTMLLIElement, "ol.shelf li").entries()) liToy.classList.toggle("made", index < toys);
	}

	#show(): void {
		this.#shelve();
		const dialogMerge = this.#dialogMerge;
		const { next, longest } = this.#box;
		dialogMerge.getElement(HTMLElement, "p.motto").classList.toggle("known", longest > 0 || this.#progress.toys > 2);
		const useNext = dialogMerge.getElement(SVGUseElement, "div.upcoming use");
		const { ownerSVGElement } = useNext;
		useNext.setAttribute("href", `#toy-${next}`);
		if (ownerSVGElement === null) return;
		ownerSVGElement.animate([{ transform: "translateX(60%) scale(0.2)" }, { transform: "translateX(-6%) scale(1.12)", offset: 0.6 }, { transform: "none" }], { duration: 320, easing: "ease-out" });
	}

	#tick(seconds: number): void {
		const cat = this.#cat;
		const box = this.#box;
		const world = this.#world;
		const clock = this.#clock + seconds;
		this.#clock = clock;
		this.#quiet = max(0, this.#quiet - seconds);
		this.#aim = MergeBox.fit(this.#aim + this.#steer * 300 * seconds, box.held);
		const sight = this.#sight();
		cat.worry = box.alarm;
		cat.update(seconds, new DOMPoint(this.#aim, MergeGame.#height - MergeBox.radius(box.held) - 5), sight);
		this.#carry(seconds, sight);
		world.update(seconds);
		this.#fusions = this.#fusions.filter((fusion) => {
			if (fusion.update(seconds)) return true;
			this.#fuse(fusion);
			return false;
		});
		for (const [index, loot] of this.#loot.entries()) loot.update(seconds, cat.slot(index), cat.layer);
		this.#shine(seconds);
		this.#live(seconds, sight);
		this.#guide();
		this.#sparks.update(seconds);
	}

	#sight(): DOMPoint {
		const star = this.#star;
		const cat = this.#cat;
		if (star !== null) return new DOMPoint(star.toy.x, star.toy.y);
		if (cat.raids) return new DOMPoint(cat.x, cat.y);
		const toy = this.#falling ?? this.#held;
		if (toy === null) return new DOMPoint(cat.handX, cat.handY);
		return new DOMPoint(toy.x, toy.y);
	}

	#carry(seconds: number, sight: DOMPoint): void {
		const toy = this.#held;
		if (toy === null) return;
		const cat = this.#cat;
		const { radius } = toy;
		const swingX = this.#swingX;
		const swingY = this.#swingY;
		const { balances } = cat;
		swingX.target = balances ? cat.x : cat.handX;
		swingY.target = balances ? cat.y - 40 - radius * 0.8 : cat.handY + radius + 5;
		swingX.update(seconds);
		swingY.update(seconds);
		const lag = ((swingX.target - swingX.value) * 0.03).clamp(-0.6, 0.6);
		toy.place(swingX.value, swingY.value, lag + sin(this.#clock * 2.3) * 0.06);
		toy.update(seconds, new DOMPoint(sight.x, sight.y + 200));
		if (!this.#wish || !cat.steady || abs(swingY.value - swingY.target) > 8) return;
		this.#drop(toy);
	}

	#shine(seconds: number): void {
		const cat = this.#cat;
		const star = this.#star;
		if (star === null) return;
		if (star.update(seconds, new DOMPoint(cat.x, cat.y))) return;
		this.#star = null;
		this.#sound.play(Tone.sparkle, 1.6);
		const gWish = this.#part("wishes").querySelector(`g[display="none"]`);
		if (gWish !== null) gWish.removeAttribute("display");
	}

	#live(seconds: number, sight: DOMPoint): void {
		const cat = this.#cat;
		const box = this.#box;
		const world = this.#world;
		const { alarm } = box;
		const edge = MergeBox.line + 64 + alarm * 90;
		const twins = this.#pair(world.toys);
		let top = Infinity;
		for (const toy of world.toys) {
			const twin = twins.get(toy);
			const peak = toy.y - toy.radius;
			const settled = toy.age > 1;
			if (settled) top = min(top, peak);
			if (settled && peak < edge) toy.mood = ToyMood.scared;
			else toy.mood = twin === undefined ? ToyMood.calm : ToyMood.glad;
			toy.update(seconds, twin === undefined ? sight : new DOMPoint(twin.x, twin.y));
		}
		const near = ((edge - top) / 64).clamp(0, 1) * 0.35;
		const pulse = 0.72 + 0.28 * sin(this.#clock * (5 + alarm * 14));
		this.#gAlarm.setAttribute("opacity", (max(near, min(1, alarm * 1.6)) * pulse).toFixed(2));
		if (cat.raids || !box.update(seconds, top, world.count)) return;
		this.#wish = false;
		cat.raid();
		this.#sound.play(Tone.hiss);
	}

	#pair(toys: Iterable<Toy>): ReadonlyMap<Toy, Toy> {
		const result: Map<Toy, Toy> = new Map();
		for (const first of toys) {
			for (const second of toys) {
				if (second === first) break;
				if (first.tier !== second.tier) continue;
				if (hypot(first.x - second.x, first.y - second.y) > first.radius * 2.7) continue;
				result.set(first, second);
				result.set(second, first);
			}
		}
		return result;
	}

	#guide(): void {
		const gGuide = this.#gGuide;
		const held = this.#held;
		const cat = this.#cat;
		if (held === null || cat.raids || cat.balances || held.y > -held.radius) return gGuide.setAttribute("display", "none");
		gGuide.removeAttribute("display");
		const { radius, tier } = held;
		const x = MergeBox.fit(held.x, tier);
		let y = MergeBox.height - radius;
		let match = false;
		for (const toy of this.#world.toys) {
			const gap = abs(toy.x - x);
			const reach = toy.radius + radius;
			if (gap >= reach) continue;
			const place = toy.y - sqrt(reach * reach - gap * gap);
			if (place >= y) continue;
			y = place;
			match = toy.tier === tier;
		}
		const start = held.y + radius + 10;
		const circleSpot = this.#circleSpot;
		this.#pathDots.setAttribute("d", `M${x.toFixed(1)} ${max(start, y).toFixed(1)}V${start.toFixed(1)}`);
		circleSpot.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(this.#clock * 20).toFixed(1)})`);
		circleSpot.setAttribute("r", String(radius));
		gGuide.setAttribute("stroke", match ? "#ffe27a" : "#fff");
		gGuide.setAttribute("opacity", match ? "0.95" : "0.5");
	}
}
//#endregion
