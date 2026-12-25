"use strict";

import "adaptive-extender/web";
import { FastEngine, Random } from "adaptive-extender/web";
import { Beat, CatFight, Field, Fur, Phase, type Incident, type Point, type Rival, type Spot } from "../models/cat-fight.js";
import { Find } from "../models/progress.js";
import { Spring } from "../models/spring.js";
import { Joint, Litter, type CatFigure } from "./fight-cat.js";
import { Conifer, Crumbs, Dents, Fort, MoonFace, Twinkles, Volley } from "./fight-set.js";
import { FindEvent } from "./find-event.js";
import { Mood, type Girl } from "./girl.js";
import { Tone, type Sound } from "./sound.js";
import { Warp } from "./warp.js";

const { sin, cos, abs, ceil, max, min, PI } = Math;
const random = Random.global;

//#region Bench
class Bench {
	#fur: Fur;
	#gBack: SVGGElement;
	#gFront: SVGGElement;
	#pathGround: SVGPathElement;
	#gLantern: SVGGElement;
	#figure: CatFigure;
	#fort: Fort;
	#gPennant: SVGGElement;
	#flutter: Warp;
	#drop: Spring = new Spring(160, 9);
	#conifer: Conifer | null;

	constructor(gBench: SVGGElement, fur: Fur) {
		this.#fur = fur;
		this.#gBack = gBench.getElement(SVGGElement, "g[data-slot=\"back\"]");
		this.#gFront = gBench.getElement(SVGGElement, "g[data-slot=\"front\"]");
		this.#pathGround = gBench.getElement(SVGPathElement, "path[data-bone=\"ground\"]");
		this.#gLantern = gBench.getElement(SVGGElement, "g[data-bone=\"lantern\"]");
		this.#figure = Litter.figure(fur, gBench.getElement(SVGGElement, "g[data-fur]"));
		this.#fort = new Fort(gBench.getElement(SVGGElement, "g[data-bone=\"fort\"]"), 16);
		this.#gPennant = gBench.getElement(SVGGElement, "g[data-bone=\"pennant\"]");
		this.#flutter = new Warp(gBench.getElements(SVGPathElement, "path[data-bone=\"mark\"]"));
		const [gFir] = gBench.getElements(SVGGElement, "g[data-bone=\"fir\"]");
		this.#conifer = gFir === undefined ? null : new Conifer(gFir);
	}

	get fur(): Fur {
		return this.#fur;
	}

	get back(): SVGGElement {
		return this.#gBack;
	}

	get front(): SVGGElement {
		return this.#gFront;
	}

	get figure(): CatFigure {
		return this.#figure;
	}

	get conifer(): Conifer | null {
		return this.#conifer;
	}

	reset(): void {
		this.#fort.melt();
		this.#drop.value = 0;
		this.#gBack.appendChild(this.#figure.element);
	}

	place({ camp }: Rival): void {
		const { post, fir } = camp;
		this.#fort.place(post);
		this.#pathGround.setAttribute("transform", `translate(0 ${post.y})`);
		this.#gLantern.setAttribute("transform", `translate(${post.x} ${post.y}) scale(${post.scale})`);
		const conifer = this.#conifer;
		if (conifer === null || fir === null) return;
		conifer.place(fir);
	}

	update(rival: Rival, clock: number, seconds: number): void {
		const { wall, fir, hits, beaten } = rival;
		this.#figure.update(rival, seconds);
		this.#fort.update(wall, 46, seconds);
		const drop = this.#drop;
		drop.target = beaten ? 60 : hits * 7;
		drop.update(seconds);
		this.#gPennant.setAttribute("transform", `translate(39 ${-wall.crest(39)})`);
		const size = max(0, min(1, (60 - drop.value) / 22));
		this.#flutter.bend((x, y) => [x * size, min(-4, y + drop.value) + sin(x * 0.24 - clock * 7) * x * 0.09]);
		const conifer = this.#conifer;
		if (conifer === null || fir === null) return;
		conifer.update(fir, clock, seconds);
	}
}
//#endregion

//#region Fish
class Fish {
	#gFish: SVGGElement;
	#flesh: Warp;
	#time: number | null = null;

	constructor(gFish: SVGGElement) {
		this.#gFish = gFish;
		this.#flesh = new Warp(gFish.getElements(SVGPathElement, "path[data-bone=\"flesh\"]"));
	}

	get delivered(): boolean {
		const time = this.#time;
		return time !== null && time > 1.5;
	}

	give(): void {
		this.#time = 0;
	}

	hide(): void {
		this.#time = null;
		this.#gFish.setAttribute("transform", "scale(0)");
	}

	update(from: Spot, to: Spot, seconds: number): void {
		const before = this.#time;
		if (before === null) return;
		const time = before + seconds;
		this.#time = time;
		const part = min(1, max(0, (time - 0.75) / 0.75));
		const calm = max(0, 1 - max(0, time - 1.5) * 0.35);
		const beat = time > 1.5 ? abs(sin((time - 1.5) * 7)) * calm : 0;
		const { x, y, scale } = from.toward(to, part);
		const size = scale * min(1, time * 4);
		this.#gFish.setAttribute("transform", `translate(${x} ${y - 4 * part * (1 - part) * 70 - beat * 9}) rotate(${part * 368 - 8}) scale(${size})`);
		const swing = part > 0 ? 9 * calm : 3;
		this.#flesh.bend((x, y) => [x, y + sin(time * 24) * swing * (x / 28) * (x / 28)]);
	}
}
//#endregion

//#region Hostess
class Hostess {
	#gHost: SVGGElement;
	#gGirl: SVGGElement;
	#patches: readonly SVGPathElement[];
	#snows: readonly Spring[];
	#duck: Spring = new Spring(260, 19);
	#push: Spring = new Spring(170, 10);
	#tilt: Spring = new Spring(90, 9);

	constructor(gBench: SVGGElement) {
		this.#gHost = gBench.getElement(SVGGElement, "g[data-bone=\"host\"]");
		this.#gGirl = gBench.getElement(SVGGElement, "g[data-bone=\"girl\"]");
		this.#patches = Array.from(gBench.getElements(SVGPathElement, "g[data-bone=\"patches\"] path"));
		this.#snows = this.#patches.map(() => new Spring(260, 13));
	}

	get slot(): SVGGElement {
		return this.#gGirl;
	}

	push(speed: number): void {
		this.#push.push(speed);
	}

	update(fight: CatFight, seconds: number): void {
		const { phase, ducked, snow, field, time } = fight;
		const duck = this.#duck;
		const push = this.#push;
		const tilt = this.#tilt;
		const fighting = phase === Phase.fight || phase === Phase.intro;
		duck.target = fighting && ducked ? 1 : 0;
		duck.update(seconds);
		push.update(seconds);
		tilt.target = phase === Phase.truce && time > 4 ? 4 : 0;
		tilt.update(seconds);
		const stretch = (duck.target - duck.value) * (duck.target === 1 ? 0.12 : 0.05);
		const { x, y, scale } = field.girl;
		const deep = max(-0.06, duck.value) * 84 * scale;
		this.#gHost.setAttribute("transform", `translate(${x + push.value} ${y + deep}) rotate(${tilt.value + push.value * 0.4}) scale(${scale * (1 + stretch)} ${scale * (1 - stretch)}) translate(0 -151)`);
		for (const [index, path] of this.#patches.entries()) {
			const spring = this.#snows[index];
			spring.target = fighting && snow > index ? 1 : 0;
			spring.update(seconds);
			path.setAttribute("opacity", String(min(1, max(0, spring.value * 3))));
			path.setAttribute("transform", `translate(0 ${(1 - spring.value) * 12})`);
		}
	}
}
//#endregion

//#region Fight game
interface FightGameEventMap {
	"find": FindEvent;
}

export class FightGame extends EventTarget {
	#dialogFight: HTMLDialogElement;
	#svgClearing: SVGSVGElement;
	#gCamera: SVGGElement;
	#gHills: SVGGElement;
	#pathGround: SVGPathElement;
	#gLantern: SVGGElement;
	#gShine: SVGGElement;
	#gGiant: SVGGElement;
	#gBeside: SVGGElement;
	#gLap: SVGGElement;
	#girl: Girl;
	#sound: Sound;
	#hostess: Hostess;
	#fort: Fort;
	#benches: ReadonlyMap<Fur, Bench>;
	#moon: MoonFace;
	#volley: Volley;
	#crumbs: Crumbs;
	#twinkles: Twinkles;
	#dents: Dents = new Dents();
	#fish: Fish;
	#lump: Warp;
	#swell: Spring = new Spring(120, 8);
	#jelly: Spring = new Spring(260, 7);
	#engine: FastEngine = new FastEngine();
	#layout: MediaQueryList = matchMedia("(orientation: landscape)");
	#stillness: MediaQueryList = matchMedia("(prefers-reduced-motion: reduce)");
	#round: number = 0;
	#fight: CatFight = new CatFight(random, Field.tall, 1);
	#phase: Phase = Phase.intro;
	#clock: number = 0;
	#busy: boolean = false;
	#next: Point | null = null;
	#held: number = 0;
	#awarded: boolean = false;

	constructor(dialogFight: HTMLDialogElement, girl: Girl, sound: Sound) {
		super();
		this.#dialogFight = dialogFight;
		this.#girl = girl;
		this.#sound = sound;
		const svgClearing = dialogFight.getElement(SVGSVGElement, "svg#clearing");
		const gYard = svgClearing.getElement(SVGGElement, "g[data-bench=\"girl\"]");
		this.#svgClearing = svgClearing;
		this.#gCamera = svgClearing.getElement(SVGGElement, "g[data-bone=\"camera\"]");
		this.#gHills = svgClearing.getElement(SVGGElement, "g[data-bone=\"hills\"]");
		this.#pathGround = gYard.getElement(SVGPathElement, "path[data-bone=\"ground\"]");
		this.#gLantern = gYard.getElement(SVGGElement, "g[data-bone=\"lantern\"]");
		this.#gShine = svgClearing.getElement(SVGGElement, "g[data-bone=\"shine\"]");
		this.#gGiant = svgClearing.getElement(SVGGElement, "g[data-bone=\"giant\"]");
		this.#gBeside = gYard.getElement(SVGGElement, "g[data-slot=\"beside\"]");
		this.#gLap = gYard.getElement(SVGGElement, "g[data-slot=\"lap\"]");
		this.#hostess = new Hostess(gYard);
		this.#fort = new Fort(gYard.getElement(SVGGElement, "g[data-bone=\"fort\"]"), 400);
		this.#benches = new Map(Object.values(Fur).map(fur => [fur, new Bench(svgClearing.getElement(SVGGElement, `g[data-bench="${fur}"]`), fur)]));
		this.#moon = new MoonFace(svgClearing.getElement(SVGGElement, "g[data-bone=\"moon\"]"));
		this.#volley = new Volley(svgClearing.getElement(SVGGElement, "g[data-bone=\"flights\"]"));
		this.#crumbs = new Crumbs(svgClearing.getElement(SVGGElement, "g[data-bone=\"crumbs\"]"));
		this.#twinkles = new Twinkles(svgClearing.getElement(SVGGElement, "g[data-bone=\"twinkles\"]"));
		this.#fish = new Fish(svgClearing.getElement(SVGGElement, "g[data-bone=\"fish\"]"));
		this.#lump = new Warp(this.#gGiant.getElements(SVGPathElement, "path[data-bone=\"snow\"]"));

		const gHome = document.body.getElement(SVGGElement, "svg#yard g#home");
		const engine = this.#engine;
		engine.addEventListener("trigger", event => this.#frame(min(0.05, engine.delta)));
		this.#layout.addEventListener("change", event => this.#arrange());
		svgClearing.addEventListener("pointerdown", event => this.#tap(event));
		dialogFight.addEventListener("pointerup", event => this.#stand());
		dialogFight.addEventListener("pointercancel", event => this.#stand());
		dialogFight.addEventListener("keydown", event => this.#press(event));
		dialogFight.addEventListener("keyup", (event) => {
			if (event.key === "ArrowDown") this.#stand();
		});
		dialogFight.getElement(HTMLButtonElement, "button#retreat").addEventListener("click", event => dialogFight.close());
		dialogFight.addEventListener("close", (event) => {
			engine.launched = false;
			this.#award();
			girl.move(gHome);
		});
	}

	addEventListener<K extends keyof FightGameEventMap>(type: K, listener: (this: FightGame, event: FightGameEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	open(): void {
		const dialogFight = this.#dialogFight;
		if (dialogFight.open) return;
		const round = this.#round + 1;
		this.#round = round;
		this.#fight = new CatFight(random, this.#field, round);
		this.#phase = Phase.intro;
		this.#busy = false;
		this.#next = null;
		this.#awarded = false;
		this.#volley.clear();
		this.#crumbs.clear();
		this.#twinkles.clear();
		this.#fish.hide();
		this.#fort.melt();
		for (const bench of this.#benches.values()) bench.reset();
		const { classList } = dialogFight;
		classList.remove("ended");
		classList.toggle("learned", round > 1);
		dialogFight.showModal();
		this.#girl.move(this.#hostess.slot);
		this.#arrange();
		this.#frame(0);
		this.#engine.launched = true;
	}

	//#region Stage
	get #field(): Field {
		return this.#layout.matches ? Field.wide : Field.tall;
	}

	#bench(fur: Fur): Bench {
		const bench = this.#benches.get(fur);
		if (bench === undefined) throw new ReferenceError(`No bench for the ${fur} cat`);
		return bench;
	}

	#arrange(): void {
		const field = this.#field;
		const fight = this.#fight;
		if (fight.field !== field) fight.arrange(field);
		const wide = field === Field.wide;
		this.#svgClearing.setAttribute("viewBox", wide ? "0 0 640 360" : "0 0 360 640");
		const { girl, moon, horizon } = field;
		this.#moon.place(moon);
		this.#gHills.setAttribute("transform", `translate(0 ${horizon + 34})`);
		this.#pathGround.setAttribute("transform", `translate(0 ${girl.y - 66 * girl.scale})`);
		this.#gLantern.setAttribute("transform", `translate(${girl.x} ${girl.y}) scale(${girl.scale})`);
		this.#fort.place(girl);
		for (const rival of fight.rivals) this.#bench(rival.fur).place(rival);
	}

	#slot(rival: Rival): SVGGElement {
		const { moving, leaving, arriving, leap, bound, camp, spot, fur } = rival;
		if (leaving && leap < 0.5) return this.#bench(fur).back;
		const there = !moving || (arriving && leap > 0.5);
		if (!there) return this.#depth(spot.y);
		if (bound === camp.post) return this.#bench(fur).back;
		if (fur === Fur.ginger && bound === camp.nest) return this.#gBeside;
		return this.#depth(bound.y);
	}

	#depth(y: number): SVGGElement {
		const { field } = this.#fight;
		if (y > field.girl.y - 78) return this.#gLap;
		for (const { fur, front } of this.#benches.values()) {
			if (y >= field.camp(fur).post.y) return front;
		}
		return this.#bench(Fur.black).front;
	}

	#aim(event: PointerEvent): Point {
		const matrix = this.#svgClearing.getScreenCTM();
		if (matrix === null) throw new ReferenceError("The clearing is not visible");
		return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
	}
	//#endregion

	//#region Input
	#tap(event: PointerEvent): void {
		const { target } = event;
		if (!(target instanceof Element)) return;
		const point = this.#aim(event);
		const gCat = target.closest("g[data-fur]");
		const bench = gCat === null ? null : this.#benches.values().find(({ figure }) => figure.element === gCat) ?? null;
		if (this.#ended) return this.#pet(bench, point);
		if (target.closest("[data-duck]") !== null && this.#fight.phase !== Phase.giant) return this.#duck();
		void this.#throw(point);
	}

	get #ended(): boolean {
		const { phase } = this.#fight;
		return phase === Phase.victory || phase === Phase.truce;
	}

	#pet(bench: Bench | null, point: Point): void {
		const { phase, settled } = this.#fight;
		if (bench !== null) {
			bench.figure.poke();
			return this.#voice(phase === Phase.truce ? Tone.purr : Tone.meow, bench.fur);
		}
		if (settled) return this.#dialogFight.close();
		this.#crumbs.splash(point, 0.6, 5);
		this.#sound.play(Tone.crunch);
	}

	#press(event: KeyboardEvent): void {
		const { key, target } = event;
		if (key === "ArrowDown") {
			event.preventDefault();
			if (event.repeat) return;
			return this.#duck();
		}
		if (key !== "Enter" && key !== " ") return;
		if (!(target instanceof SVGElement)) return;
		event.preventDefault();
		const bench = this.#benches.values().find(({ figure }) => figure.element === target);
		if (bench === undefined) return this.#duck();
		const { head } = this.#fight.rival(bench.fur);
		if (this.#ended) return this.#pet(bench, head);
		void this.#throw(head);
	}

	#duck(): void {
		const fight = this.#fight;
		this.#dialogFight.classList.add("learned");
		if (fight.phase === Phase.covered) {
			this.#hostess.push(60);
			return this.#crumbs.splash(this.#girl.center, 0.8, 6);
		}
		if (!fight.ducked) this.#sound.play(Tone.crunch, 1.2);
		fight.ducked = true;
		this.#held = Infinity;
	}

	#stand(): void {
		if (this.#fight.ducked) this.#held = min(this.#held, 0.4);
	}

	async #throw(point: Point): Promise<void> {
		const fight = this.#fight;
		this.#dialogFight.classList.add("learned");
		if (fight.phase === Phase.giant) return fight.toss(point, point);
		if (fight.phase === Phase.covered || fight.phase === Phase.roll) return this.#shrug();
		if (this.#busy) {
			this.#next = point;
			return;
		}
		this.#busy = true;
		fight.ducked = false;
		const hand = await this.#girl.toss(new DOMPoint(point.x, point.y));
		if (fight !== this.#fight) return;
		this.#busy = false;
		if (!this.#engine.launched) return;
		if (fight.phase === Phase.fight || fight.phase === Phase.intro) {
			fight.toss(hand, point);
			this.#sound.play(Tone.toss, random.number(0.92, 1.1));
		}
		const next = this.#next;
		this.#next = null;
		if (next !== null) void this.#throw(next);
	}

	#shrug(): void {
		this.#hostess.push(random.boolean() ? 50 : -50);
		this.#sound.play(Tone.shiver);
	}
	//#endregion

	//#region Frame
	#frame(seconds: number): void {
		const fight = this.#fight;
		const clock = this.#clock + seconds;
		this.#clock = clock;
		this.#held -= seconds;
		if (this.#held <= 0) fight.ducked = false;
		for (const incident of fight.update(seconds)) this.#react(incident);
		const { phase, rivals, balls, dazzled, wall } = fight;
		if (phase !== this.#phase) {
			this.#phase = phase;
			this.#shift(phase);
		}
		for (const rival of rivals) {
			const bench = this.#bench(rival.fur);
			bench.update(rival, clock, seconds);
			const { element } = bench.figure;
			const gSlot = this.#slot(rival);
			if (element.parentNode !== gSlot) gSlot.appendChild(element);
		}
		this.#fort.update(wall, 76, seconds);
		this.#hostess.update(fight, seconds);
		this.#moon.update(dazzled, phase === Phase.truce, seconds);
		this.#volley.update(balls);
		this.#crumbs.update(seconds);
		this.#twinkles.update(seconds);
		this.#dents.update(seconds);
		this.#hoist(seconds);
		this.#deliver(seconds);
		this.#film();
		if (fight.settled) this.#dialogFight.classList.add("ended");
		if (phase === Phase.truce && fight.time > 4.6) this.#award();
	}

	#hoist(seconds: number): void {
		const swell = this.#swell;
		const jelly = this.#jelly;
		const { phase, giant, time, field } = this.#fight;
		const clock = this.#clock;
		swell.target = phase === Phase.giant ? min(1, 0.34 * ceil(time / 0.32)) : 1;
		if (phase !== Phase.giant && giant === null) {
			swell.value = 0;
			swell.target = 0;
		}
		swell.update(seconds);
		jelly.update(seconds);
		const held = field.girl.outside({ x: 0, y: -250 + sin(clock * 5) * 3 });
		const { x, y, scale } = giant === null ? held : giant.spot;
		const size = (giant === null ? 58 * scale : giant.radius) / 44 * max(0, swell.value);
		const squash = jelly.value + sin(clock * 9) * 0.02;
		this.#gGiant.setAttribute("transform", `translate(${x} ${y}) scale(${size * (1 + squash)} ${size * (1 - squash)}) rotate(${giant === null ? sin(clock * 3) * 5 : clock * 420})`);
		if (size > 0) this.#lump.bend((x, y) => [x * (1 + 0.04 * sin(y * 0.09 + clock * 8)), y * (1 + 0.04 * sin(x * 0.09 + clock * 7))]);
	}

	#deliver(seconds: number): void {
		const fight = this.#fight;
		const fish = this.#fish;
		const { girl } = fight.field;
		const { figure } = this.#bench(Fur.ginger);
		const before = fish.delivered;
		fish.update(fight.rival(Fur.ginger).spot.outside(figure.paw), girl.outside({ x: 58, y: -88 }), seconds);
		if (before || !fish.delivered) return;
		this.#girl.cheer();
		this.#sound.play(Tone.splat, 1.3);
		this.#award();
	}

	#film(): void {
		const { phase, time, field } = this.#fight;
		const wide = field === Field.wide;
		const { x, y } = field.girl;
		const still = this.#stillness.matches;
		let zoom = 1;
		let shiftX = 0;
		let shiftY = 0;
		let shine = 0;
		if (phase === Phase.victory) {
			const part = this.#ease(time - 0.6, still ? 0 : 1.8);
			zoom = wide ? 1 : 1 - 0.15 * part;
			shiftX = wide ? 0 : 6 * part;
			shiftY = (wide ? -40 : 30) * part;
		}
		if (phase === Phase.truce) {
			const part = this.#ease(time - 1.4, still ? 0 : 4);
			zoom = still ? 1 : 1 + (wide ? 0.22 : 0.26) * part;
			shiftX = ((wide ? 320 : 180) - (x + 57) * zoom) * part;
			shiftY = ((wide ? 178 : 386) - (y - 98) * zoom) * part;
			shine = this.#ease(time - 1.6, 4);
			if (time > 3.4 && random.boolean(0.12)) this.#crumbs.glow({ x: x + random.number(-80, 190), y: y - random.number(20, 130) });
		}
		this.#gCamera.setAttribute("transform", `translate(${shiftX} ${shiftY}) scale(${zoom})`);
		const gShine = this.#gShine;
		gShine.setAttribute("transform", `translate(${x + 44} ${y - 90}) scale(${1 + sin(this.#clock * 1.4) * 0.03})`);
		gShine.setAttribute("opacity", String(shine));
	}

	#ease(time: number, span: number): number {
		if (time <= 0) return 0;
		if (time >= span) return 1;
		return (1 - cos(time / span * PI)) / 2;
	}
	//#endregion

	//#region Reactions
	#voice(tone: Tone, fur: Fur | null): void {
		const pitch = fur === Fur.grey ? 0.68 : fur === Fur.black ? 1.4 : 1;
		this.#sound.play(tone, pitch * random.number(0.95, 1.05));
	}

	#award(): void {
		if (this.#awarded || !this.#ended) return;
		this.#awarded = true;
		this.dispatchEvent(new FindEvent(this.#fight.phase === Phase.truce ? Find.truce : Find.duel));
	}

	#shift(phase: Phase): void {
		const girl = this.#girl;
		const sound = this.#sound;
		switch (phase) {
		case Phase.covered:
			void girl.cover();
			this.#next = null;
			return sound.play(Tone.giggle, 0.8);
		case Phase.giant:
			void girl.feel(Mood.glad, 3000);
			return sound.play(Tone.slide);
		case Phase.roll: {
			const { x, y } = this.#fight.rival(Fur.ginger).spot;
			void girl.toss(new DOMPoint(x, y));
			return sound.play(Tone.toss, 0.6);
		}
		case Phase.victory:
			void girl.feel(Mood.glad, 7000);
			return sound.play(Tone.jingle);
		case Phase.truce:
			void girl.feel(Mood.wow, 2200);
			void this.#melt();
			return sound.play(Tone.meow, 1.2);
		}
	}

	async #melt(): Promise<void> {
		const fight = this.#fight;
		await Promise.asTimeout(2600);
		if (fight !== this.#fight || !this.#engine.launched) return;
		const girl = this.#girl;
		girl.look(new DOMPoint(fight.rival(Fur.ginger).spot.x, fight.field.girl.y));
		this.#sound.play(Tone.purr);
		while (fight === this.#fight && this.#engine.launched) {
			void girl.feel(Mood.glad, 1500);
			await Promise.asTimeout(1000);
		}
	}

	#react({ beat, spot, fur }: Incident): void {
		const crumbs = this.#crumbs;
		const sound = this.#sound;
		const girl = this.#girl;
		const twinkles = this.#twinkles;
		const { scale } = spot;
		switch (beat) {
		case Beat.head:
			crumbs.splash(spot, scale, 14);
			sound.play(Tone.splat, 1.1);
			return this.#voice(Tone.meow, fur);
		case Beat.body:
			crumbs.splash(spot, scale, 9);
			sound.play(Tone.splat, 0.8);
			return this.#voice(Tone.hiss, fur);
		case Beat.dizzy:
			crumbs.splash(spot, scale, 14);
			sound.play(Tone.splat);
			return sound.play(Tone.sparkle);
		case Beat.wall:
			crumbs.chunk(spot, scale, 7);
			return sound.play(Tone.crunch);
		case Beat.miss: return this.#voice(Tone.giggle, fur);
		case Beat.mercy:
			crumbs.splash(spot, scale * 0.6, 5);
			return this.#voice(Tone.yawn, fur);
		case Beat.surrender:
			crumbs.splash(spot, scale, 16);
			void girl.feel(Mood.glad, 1500);
			sound.play(Tone.cloth);
			return this.#voice(Tone.meow, fur);
		case Beat.fir:
			this.#shiver(fur);
			crumbs.chunk(spot, 1.5, 14);
			return sound.play(Tone.slide);
		case Beat.bare:
			this.#shiver(fur);
			crumbs.splash(spot, 0.5, 4);
			return sound.play(Tone.creak);
		case Beat.buried:
			crumbs.chunk(spot.outside({ x: 0, y: -60 }), scale, 12);
			sound.play(Tone.puff);
			return this.#voice(Tone.meow, fur);
		case Beat.moon:
			if (this.#phase === Phase.roll) {
				this.#moon.crown();
				crumbs.burst(spot, 1);
				return sound.play(Tone.splat, 0.6);
			}
			twinkles.add({ x: spot.x + random.number(-34, 34), y: spot.y - random.number(44, 70) });
			return sound.play(Tone.sparkle, 0.8);
		case Beat.sky:
			twinkles.add(spot);
			return sound.play(Tone.sparkle, random.number(0.9, 1.3));
		case Beat.snow:
			crumbs.splash(spot, scale, 8);
			this.#dents.add(this.#depth(spot.y), spot);
			return sound.play(Tone.crunch, 0.9);
		case Beat.burst:
			crumbs.burst(spot, max(0.8, scale));
			return sound.play(Tone.puff, 1.2);
		case Beat.throw:
			girl.look(new DOMPoint(spot.x, spot.y - 60));
			return sound.play(Tone.toss, fur === Fur.grey ? 0.6 : fur === Fur.black ? 1.5 : 1);
		case Beat.hurt:
			crumbs.splash(spot, 1.1, 16);
			this.#hostess.push(fur === Fur.grey ? -190 : -90);
			void girl.feel(Mood.wow, 700);
			return sound.play(Tone.splat);
		case Beat.shield:
			crumbs.chunk(spot, 1, fur === Fur.grey ? 14 : 7);
			return sound.play(Tone.crunch, fur === Fur.grey ? 0.6 : 0.9);
		case Beat.dodge:
			void girl.feel(Mood.glad, 900);
			return sound.play(Tone.cloth, 1.4);
		case Beat.covered:
			crumbs.splash(spot, 1.6, 26);
			return sound.play(Tone.splat, 0.6);
		case Beat.flat:
			this.#jelly.push(5);
			crumbs.chunk(spot, 1.2, 12);
			sound.play(Tone.puff, 0.6);
			return this.#voice(Tone.meow, fur);
		case Beat.doubt: return this.#voice(Tone.meow, fur);
		case Beat.alarm: return this.#voice(Tone.hiss, fur);
		case Beat.gift:
			this.#fish.give();
			return sound.play(Tone.pop);
		}
	}

	#shiver(fur: Fur | null): void {
		if (fur === null) return;
		const { conifer, figure } = this.#bench(fur);
		if (conifer !== null) conifer.hit();
		figure.push(Joint.earLeft, 200);
		figure.push(Joint.gazeY, -160);
	}
	//#endregion
}
//#endregion
