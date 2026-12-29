"use strict";

import "adaptive-extender/web";
import { FastEngine } from "adaptive-extender/web";
import { Find, Outfit, type Progress } from "../models/progress.js";
import { Deed, Yard } from "../models/yard.js";
import { type Actor, Joint, Stage } from "./actor.js";
import { Bird, Cat, Owl, Rabbit } from "./animals.js";
import { FindEvent } from "./find-event.js";
import { Box, Chapel, Hill, Lantern, Shell, Snowman, Tree } from "./garden.js";
import { Girl, Mood } from "./girl.js";
import { Ground } from "./ground.js";
import { Guide } from "./guide.js";
import { Moon, Sky } from "./heaven.js";
import { Chimney, Door, Pane, Roof } from "./house.js";
import { Glow, Light } from "./light.js";
import { Bit, Particles } from "./particles.js";
import { Snowball } from "./snowball.js";
import { Tone, type Sound } from "./sound.js";
import { Weather } from "./weather.js";

const { min } = Math;

//#region Scene
interface SceneEventMap {
	"find": FindEvent;
	"dress": Event;
	"merge": Event;
	"fight": Event;
}

export class Scene extends EventTarget {
	#svgYard: SVGSVGElement;
	#girl: Girl;
	#progress: Progress;
	#stage: Stage;
	#snowball: Snowball;
	#weather: Weather;
	#guide: Guide;
	#yard: Yard = new Yard();
	#actors: ReadonlyMap<string, Actor>;
	#woods: Map<Element, Joint> = new Map();
	#cat: Cat;
	#box: Box;
	#bird: Bird;
	#tree: Tree;
	#lantern: Lantern;
	#ground: Ground;
	#timers: Map<string, number> = new Map();
	#busy: Set<Actor> = new Set();
	#queue: Map<Actor, readonly [string, DOMPoint]> = new Map();
	#shining: boolean = false;
	#breath: number = 2;
	paused: boolean = false;

	constructor(body: HTMLElement, sound: Sound, progress: Progress) {
		super();
		const svgYard = body.getElement(SVGSVGElement, "svg#yard");
		this.#svgYard = svgYard;
		this.#girl = new Girl(svgYard.getElement(SVGGElement, "g#girl"));
		this.#progress = progress;
		const gFlights = svgYard.getElement(SVGGElement, "g#flights");
		const particles = new Particles(gFlights);
		const light = new Light(body.getElement(HTMLCanvasElement, "canvas#shade"), body.getElement(HTMLCanvasElement, "canvas#bloom"));
		const stage = new Stage(particles, sound, light);
		this.#stage = stage;
		this.#snowball = new Snowball(gFlights);
		this.#weather = new Weather(body.getElement(HTMLCanvasElement, "canvas#snowfall"));
		this.#guide = new Guide(svgYard.getElement(SVGGElement, "g#hint"));
		const group = Scene.#group.bind(Scene, svgYard);
		this.#cat = new Cat(group("cat"), stage);
		this.#box = new Box(group("box"), stage);
		this.#bird = new Bird(group("bird"), stage);
		this.#tree = new Tree(group("tree"), stage);
		this.#lantern = new Lantern(group("lamp"), stage);
		this.#ground = new Ground(group("ground"), stage, svgYard);
		const snowman = new Snowman(group("belly"), stage);
		this.#actors = new Map<string, Actor>([
			["sky", new Sky(group("sky"), stage)],
			["moon", new Moon(group("moon"), stage, group("cloud"))],
			["rabbit", new Rabbit(group("rabbit"), stage)],
			["hill", new Hill(group("hill"), stage)],
			["chapel", new Chapel(group("chapel"), stage)],
			["chimney", new Chimney(group("chimney"), stage)],
			["door", new Door(group("door"), stage)],
			["window", new Pane(group("window"), stage)],
			["roof", new Roof(group("roof"), stage, group("heap"))],
			["ground", this.#ground],
			["tree", this.#tree],
			["owl", new Owl(group("owl"), stage)],
			["lamp", this.#lantern],
			["bird", this.#bird],
			["belly", snowman],
			["head", snowman],
			["hat", snowman],
			["shell", new Shell(group("shell"), stage, group("tide"))],
			["box", this.#box],
			["cat", this.#cat],
		]);
		for (const gFir of svgYard.querySelectorAll<SVGGElement>("g[data-part='fir']")) this.#woods.set(gFir, new Joint(gFir.getElement(SVGGElement, "g[data-part='sway']"), 90, 3.4));
		svgYard.addEventListener("pointerdown", event => this.#tap(event.target, event.clientX, event.clientY));
		svgYard.addEventListener("keydown", event => this.#press(event));
		window.addEventListener("resize", event => light.refresh());
		if (progress.finds.has(Find.ending)) this.#feast();
		const engine = new FastEngine({ launch: true });
		engine.addEventListener("trigger", event => this.#update(min(0.05, engine.delta)));
	}

	static #group(svgYard: SVGSVGElement, id: string): SVGGElement {
		return svgYard.getElement(SVGGElement, `g#${id}`);
	}

	addEventListener<K extends keyof SceneEventMap>(type: K, listener: (this: Scene, event: SceneEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	get girl(): Girl {
		return this.#girl;
	}

	#update(seconds: number): void {
		const girl = this.#girl;
		girl.update(seconds);
		const { light, particles, sound } = this.#stage;
		sound.ambience.update(seconds, this.paused);
		if (this.paused) return;
		for (const actor of new Set(this.#actors.values())) actor.update(seconds);
		for (const joint of this.#woods.values()) joint.update(seconds);
		this.#weather.update(seconds);
		light.update(seconds, this.#svgYard);
		this.#breath -= seconds;
		if (this.#breath < 0) {
			this.#breath = 3.4;
			const { mouth } = girl;
			particles.float(mouth, Bit.breath, new DOMPoint(16, -14));
		}
		const guide = this.#guide;
		const name = guide.update(seconds, this.#progress, this.#yard);
		if (name !== null) guide.glint(particles, this.#middle(name));
	}

	#middle(name: string): DOMPoint {
		const svgYard = this.#svgYard;
		const matrix = ReferenceError.suppress(svgYard.getScreenCTM(), "The yard is not visible");
		const { x, y, width, height } = svgYard.getElement(SVGGElement, `g#${name}`).getBoundingClientRect();
		return new DOMPoint(x + width / 2, y + height / 2).matrixTransform(matrix.inverse());
	}

	async welcome(): Promise<void> {
		const progress = this.#progress;
		await Promise.asTimeout(1300);
		if (progress.finds.size > 0) return;
		const { sound } = this.#stage;
		sound.play(Tone.meow);
		await this.#cat.hurl(this.#snowball, this.#girl);
		if (progress.finds.size > 0) return;
		this.#guide.point(new DOMPoint(218, 590));
	}

	refresh(): void {
		const progress = this.#progress;
		this.#girl.wear(progress);
		this.#tree.hang(progress.toys);
		void this.#shine();
	}

	close(): void {
		this.#box.close();
	}

	#press(event: KeyboardEvent): void {
		if (event.key !== "Enter" && event.key !== " ") return;
		const { target } = event;
		if (!(target instanceof Element)) return;
		event.preventDefault();
		const { x, y, width, height } = target.getBoundingClientRect();
		const { innerWidth, innerHeight } = window;
		this.#tap(target, (x + width / 2).clamp(0, innerWidth), (y + height / 2).clamp(0, innerHeight));
	}

	#tap(target: EventTarget | null, x: number, y: number): void {
		if (!(target instanceof Element)) return;
		this.#guide.rest();
		if (this.#girl.holds(target)) {
			this.#stage.sound.play(Tone.cloth);
			this.dispatchEvent(new Event("dress"));
			return;
		}
		const matrix = this.#svgYard.getScreenCTM();
		if (matrix === null) return;
		const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
		if (target.closest("g#chapel") !== null) return void this.#pray(point);
		void this.#throw(target, point);
	}

	async #pray(point: DOMPoint): Promise<void> {
		const girl = this.#girl;
		const { sound, particles } = this.#stage;
		const chapel = ReferenceError.suppress(this.#actors.get("chapel"), "There is no chapel in the yard");
		if (girl.praying || this.#busy.has(chapel)) return particles.float(point, Bit.star, new DOMPoint(0, -34));
		const { x, y } = await girl.pray(point);
		sound.play(Tone.sparkle, 0.7);
		for (let count = 0; count < 3; count++) {
			particles.float(new DOMPoint(x, y), Bit.star, new DOMPoint(137 - x, 366 - y));
			await Promise.asTimeout(320);
		}
		await Promise.asTimeout(700);
		await this.#strike("chapel", point);
	}

	async #throw(target: Element, point: DOMPoint): Promise<void> {
		const { sound } = this.#stage;
		const hand = await this.#girl.toss(point);
		sound.play(Tone.toss);
		await this.#snowball.fly(hand, point);
		this.dispatchEvent(new FindEvent(Find.first));
		const name = target.closest("g[data-part='piles']") === null ? target.closest("g.thing")?.id : "ground";
		if (name === undefined) return this.#miss(target, point);
		if (name !== "ground") sound.play(Tone.splat);
		await this.#strike(name, point);
	}

	#miss(target: Element, point: DOMPoint): void {
		const { sound, particles } = this.#stage;
		sound.play(Tone.splat);
		const gFir = target.closest("g[data-part='fir']");
		const joint = gFir === null ? undefined : this.#woods.get(gFir);
		if (joint === undefined) return particles.splat(point);
		joint.swing(point.x % 2 < 1 ? 80 : -80);
		joint.squash(1.6);
		particles.burst(point, Bit.snow, 14);
	}

	async #strike(name: string, point: DOMPoint): Promise<void> {
		if (name === "ground") {
			const pile = this.#ground.heap(point);
			if (pile.finished) this.dispatchEvent(new FindEvent(Find.mini));
			return;
		}
		const actor = ReferenceError.suppress(this.#actors.get(name), `Nobody plays '${name}'`);
		const { particles } = this.#stage;
		const busy = this.#busy;
		const queue = this.#queue;
		if (busy.has(actor)) {
			particles.splat(point);
			queue.set(actor, [name, point]);
			return;
		}
		clearTimeout(this.#timers.get(name));
		const yard = this.#yard;
		const { deed, find } = yard.hit(name);
		if (name !== "sky") busy.add(actor);
		if (find !== null) this.dispatchEvent(new FindEvent(find));
		this.#echo(deed);
		await actor.act(deed, point);
		if (deed === Deed.revenge) await this.#cat.hurl(this.#snowball, this.#girl);
		busy.delete(actor);
		if (deed === Deed.open) this.dispatchEvent(new Event("merge"));
		if (deed === Deed.duel) this.dispatchEvent(new Event("fight"));
		this.#schedule(name, actor);
		const next = queue.get(actor);
		if (next === undefined) return;
		queue.delete(actor);
		if (!this.paused) await this.#strike(...next);
	}

	#echo(deed: Deed): void {
		const weather = this.#weather;
		const yard = this.#yard;
		const girl = this.#girl;
		const { classList } = this.#svgYard;
		switch (deed) {
		case Deed.dim:
		case Deed.shine:
			void this.#bird.act(Deed.puff, new DOMPoint(182, 347));
			classList.toggle("unlit", !yard.lamp);
			break;
		case Deed.hide:
		case Deed.rise:
			classList.toggle("moonless", !yard.moon);
			break;
		case Deed.slide:
			weather.gust(120);
			void girl.feel(Mood.wow, 1300);
			return;
		case Deed.behead:
		case Deed.cough:
		case Deed.answer:
			void girl.feel(Mood.wow, 1400);
			return;
		case Deed.toll:
			weather.calm(8);
			this.#stage.sound.ambience.calm(8);
			return;
		case Deed.surge: return girl.cheer();
		default: return;
		}
		if (yard.dark) this.dispatchEvent(new FindEvent(Find.dark));
		void this.#shine();
	}

	async #shine(): Promise<void> {
		const girl = this.#girl;
		const ready = this.#yard.spotlight && this.#progress.outfit === Outfit.gown;
		if (!ready || this.#shining) return;
		this.#shining = true;
		const { light, sound } = this.#stage;
		const lantern = this.#lantern;
		await Promise.asTimeout(700);
		sound.play(Tone.creak, 1.2);
		lantern.point(true);
		light.turn(Glow.spot, 1);
		await Promise.asTimeout(700);
		this.dispatchEvent(new FindEvent(Find.spotlight));
		void girl.bow();
		for (let count = 0; count < 7; count++) {
			sound.play(Tone.click, 1.5);
			light.jolt(Glow.flash, 0.35);
			this.admire();
			await Promise.asTimeout(420 + count % 3 * 160);
			if (count === 3) girl.twirl();
		}
		await Promise.asTimeout(1500);
		lantern.point(false);
		light.turn(Glow.spot, 0);
		await Promise.asTimeout(20000);
		this.#shining = false;
	}

	admire(): void {
		for (const name of ["cat", "bird", "belly", "tree", "ground", "rabbit"]) this.#actors.get(name)?.admire();
	}

	#feast(): void {
		this.#svgYard.classList.add("festive");
		const { light } = this.#stage;
		for (const glow of [Glow.tree, Glow.window, Glow.chapel]) light.turn(glow, 1);
	}

	async celebrate(): Promise<void> {
		const { particles, sound, light } = this.#stage;
		const sky = this.#actors.get("sky");
		sound.play(Tone.finale);
		this.#girl.cheer();
		this.#feast();
		for (let count = 0; count < 9; count++) {
			const point = new DOMPoint(50 + count * 97 % 270, 110 + count * 61 % 150);
			particles.burst(point, Bit.confetti, 16);
			particles.burst(point, Bit.star, 12);
			light.jolt(Glow.flash, 0.4);
			if (count % 3 === 0) void sky?.act(Deed.comet, point);
			this.admire();
			await Promise.asTimeout(650);
		}
	}

	#schedule(name: string, actor: Actor): void {
		const chain = this.#yard.chain(name);
		const { rest } = chain;
		if (rest === null) return;
		this.#timers.set(name, window.setTimeout(() => {
			chain.settle();
			actor.settle();
		}, rest));
	}
}
//#endregion
