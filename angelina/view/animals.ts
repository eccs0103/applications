"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Deed } from "../models/yard.js";
import { Actor, type Joint, type Stage } from "./actor.js";
import { type Girl } from "./girl.js";
import { Bit } from "./particles.js";
import { type Snowball } from "./snowball.js";
import { Tone } from "./sound.js";

const { sin, PI } = Math;
const random = Random.global;

//#region Cat
export class Cat extends Actor {
	#tail: Joint;
	#face: Joint;
	#arm: Joint;
	#body: Joint;
	#ears: Joint[];
	#time: number = 0;
	#wag: number = 1;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#tail = this.joint("g[data-part='tail']", 50, 5);
		this.#face = this.joint("g[data-part='face']", 130, 7);
		this.#arm = this.joint("g[data-part='arm']", 240, 16);
		this.#body = this.joint("g[data-part='body']", 150, 7);
		this.#ears = [this.joint("g[data-part='ear'].left", 200, 8), this.joint("g[data-part='ear'].right", 200, 8)];
		this.look("calm");
	}

	#prick(angle: number): void {
		const [left, right] = this.#ears;
		left.turn(-angle);
		right.turn(angle);
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const heart = new DOMPoint(214, 578);
		const gMess = this.part("g.mess");
		this.#face.swing(x < 214 ? 170 : -170);
		switch (deed) {
		case Deed.startle:
			sound.play(Tone.meow, 1.3);
			this.look("wow");
			gMess.classList.add("shown");
			this.#prick(26);
			this.#body.squash(-3);
			await this.play(this.part("g[data-part='body']"), [{ translate: "0 0" }, { translate: "0 -30px", easing: "ease-in" }, { translate: "0 0" }], 420);
			this.#body.squash(3);
			await Promise.asTimeout(900);
			this.#prick(0);
			this.look("calm");
			return;
		case Deed.glare:
			this.look("cross");
			sound.play(Tone.hiss, 1);
			this.#prick(-24);
			this.#wag = 4;
			for (let count = 0; count < 5; count++) {
				this.#face.swing(count % 2 === 0 ? 320 : -320);
				await Promise.asTimeout(80);
			}
			gMess.classList.remove("shown");
			particles.burst(heart, Bit.snow, 14);
			return;
		case Deed.revenge: return this.look("smug");
		default:
			gMess.classList.remove("shown");
			this.look("smug");
			sound.play(Tone.meow, 0.8);
			this.#arm.turn(-70);
			this.#body.swell(0.12);
			await Promise.asTimeout(700);
			this.#arm.turn(0);
			this.#body.swell(0);
			this.#prick(0);
			this.#wag = 1;
		}
	}

	async hurl(snowball: Snowball, girl: Girl): Promise<void> {
		const { sound } = this.stage;
		const { classList } = this.thing;
		const body = this.#body;
		const arm = this.#arm;
		this.#wag = 3;
		this.look("smug");
		body.swell(-0.16);
		for (let count = 0; count < 4; count++) {
			body.swing(count % 2 === 0 ? 50 : -50);
			await Promise.asTimeout(110);
		}
		classList.add("armed");
		arm.turn(62);
		await Promise.asTimeout(260);
		body.swell(0.12);
		arm.turn(-38);
		await Promise.asTimeout(90);
		classList.remove("armed");
		sound.play(Tone.toss, 0.9);
		body.swell(0);
		await snowball.fly(new DOMPoint(186, 566), girl.center);
		sound.play(Tone.splat, 0.8);
		arm.turn(0);
		await girl.cover();
		sound.play(Tone.purr, 1);
		this.look("glad");
		this.#prick(0);
		void this.#relax();
	}

	admire(): void {
		this.look("glad");
		this.#wag = 3;
		super.admire();
		void this.#relax();
	}

	async #relax(): Promise<void> {
		await Promise.asTimeout(2200);
		this.#wag = 1;
		this.look("calm");
	}

	update(seconds: number): void {
		const wag = this.#wag;
		this.#time += seconds * (1.4 + wag);
		this.#tail.turn(sin(this.#time) * (6 + wag * 4));
		super.update(seconds);
		if (random.boolean(seconds * 0.25)) this.#ears[random.boolean() ? 0 : 1].swing(260);
	}
}
//#endregion

//#region Rabbit
export class Rabbit extends Actor {
	static #spots: readonly (readonly [number, number])[] = [[330, 408], [204, 397], [346, 404]];
	#left: Joint;
	#right: Joint;
	#spot: number = 0;
	#busy: boolean = false;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#left = this.joint("g[data-part='ear'].left", 160, 6);
		this.#right = this.joint("g[data-part='ear'].right", 160, 6);
		this.#stand();
	}

	#stand(): readonly [number, number] {
		const spot = Rabbit.#spots[this.#spot];
		const [x, y] = spot;
		this.thing.setAttribute("transform", `translate(${x - 330} ${y - 388})`);
		return spot;
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const spots = Rabbit.#spots;
		if (this.#busy) return;
		this.#busy = true;
		const { sound, particles } = this.stage;
		const gHopper = this.part("g[data-part='hopper']");
		this.#left.swing(-260);
		this.#right.swing(260);
		if (deed === Deed.duck) {
			sound.play(Tone.pop, 1.7);
			await gHopper.animate([{ translate: "0 0" }, { translate: "0 -10px", offset: 0.3 }, { translate: "0 46px" }], { duration: 300, fill: "forwards" }).finished;
			await Promise.asTimeout(500);
			this.#spot = (this.#spot + 1) % spots.length;
			this.#stand();
			const [animation] = gHopper.getAnimations();
			await this.play(gHopper, [{ translate: "0 46px" }, { translate: "0 -8px", offset: 0.7 }, { translate: "0 0" }], 420);
			animation?.cancel();
			this.#busy = false;
			return;
		}
		const [x, y] = spots[this.#spot];
		sound.play(Tone.pop, 1.4);
		particles.burst(new DOMPoint(x, y + 10), Bit.snow, 10);
		const frames: Keyframe[] = [];
		const hops = 5;
		for (let index = 0; index <= hops * 4; index++) {
			const part = index / (hops * 4);
			const wave = sin(index % 4 / 4 * PI);
			frames.push({ translate: `${-part * 150}px ${-24 - wave * 34 * (1 - part * 0.6) - part * 8}px`, scale: `${1 - part * 0.7 - wave * 0.05} ${1 - part * 0.7 + wave * 0.12}`, rotate: `${-10 + index % 4 * 6}deg`, opacity: part > 0.94 ? 0 : 1 });
		}
		this.thing.classList.add("free");
		const run = gHopper.animate(frames, { duration: 2300, fill: "forwards" });
		for (let count = 0; count < hops; count++) {
			sound.play(Tone.crunch, 1.7);
			await Promise.asTimeout(440);
		}
		await run.finished;
		this.thing.classList.remove("free");
		await Promise.asTimeout(6000);
		this.#spot = 0;
		this.#stand();
		await this.play(gHopper, [{ translate: "0 46px" }, { translate: "0 0" }], 600);
		run.cancel();
		this.#busy = false;
	}

	update(seconds: number): void {
		super.update(seconds);
		if (random.boolean(seconds * 0.4)) this.#left.swing(170);
		if (random.boolean(seconds * 0.3)) this.#right.swing(-170);
	}
}
//#endregion

//#region Bird
export class Bird extends Actor {
	static #perches: readonly (readonly [number, number])[] = [[182, 347], [58, 316], [256, 344]];
	#puffer: Joint;
	#beak: Joint;
	#wing: Joint;
	#perch: number = 0;
	#turn: number = 0;
	#busy: boolean = false;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#puffer = this.joint("g.puffer", 180, 8);
		this.#beak = this.joint("g[data-part='beak']", 170, 9);
		this.#wing = this.joint("g.wing", 150, 7);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const [x, y] = Bird.#perches[this.#perch];
		const { classList } = this.thing;
		const puffer = this.#puffer;
		switch (deed) {
		case Deed.puff:
			sound.play(Tone.flutter, 1);
			classList.add("angry");
			puffer.swell(-0.42);
			puffer.squash(3);
			particles.burst(new DOMPoint(x, y - 12), Bit.feather, 5);
			void this.#smooth();
			return;
		case Deed.scold:
			puffer.swell(-0.25);
			for (let count = 0; count < 4; count++) {
				sound.play(Tone.chirp, 1 + count * 0.12);
				this.#beak.swing(-300);
				this.#wing.swing(-420);
				particles.float(new DOMPoint(x - 8, y - 20), Bit.note, new DOMPoint(-46 - count * 8, -30 + count * 12));
				await this.play(this.part("g[data-part='perch']"), [{ translate: "0 0" }, { translate: "0 -9px" }, { translate: "0 0" }], 190);
			}
			return;
		default: return this.flee();
		}
	}

	async #smooth(): Promise<void> {
		const turn = ++this.#turn;
		await Promise.asTimeout(5000);
		if (turn !== this.#turn || this.#busy) return;
		this.#puffer.swell(0);
		this.thing.classList.remove("angry");
		this.stage.sound.play(Tone.flutter, 1.4);
	}

	async flee(): Promise<void> {
		const perches = Bird.#perches;
		const puffer = this.#puffer;
		if (this.#busy) return;
		this.#busy = true;
		const { sound, particles } = this.stage;
		const { thing } = this;
		const { classList } = thing;
		const [x, y] = perches[this.#perch];
		this.#perch = (this.#perch + 1) % perches.length;
		const [x2, y2] = perches[this.#perch];
		puffer.swell(0);
		classList.add("flying");
		sound.play(Tone.flutter, 1.2);
		particles.burst(new DOMPoint(x, y - 12), Bit.feather, 6);
		const dx = x2 - x;
		const dy = y2 - y;
		const frames = Array.from({ length: 13 }, (unused, index): Keyframe => {
			const part = index / 12;
			const loop = part * 2 * PI;
			return { translate: `${dx * part + sin(loop) * 80}px ${dy * part - sin(part * PI) * 110 + sin(loop * 2) * 14}px` };
		});
		await thing.animate(frames, { duration: 2600, easing: "ease-in-out" }).finished;
		thing.setAttribute("transform", `translate(${x2 - 182} ${y2 - 347})`);
		classList.remove("flying", "angry");
		puffer.squash(2.4);
		sound.play(Tone.chirp, 1.3);
		this.#busy = false;
	}

	update(seconds: number): void {
		super.update(seconds);
		if (random.boolean(seconds * 0.35)) this.#beak.swing(random.boolean() ? 150 : -150);
		if (random.boolean(seconds * 0.12)) this.#puffer.squash(1.6);
	}
}
//#endregion

//#region Owl
export class Owl extends Actor {
	#mask: Joint;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#mask = this.joint("g[data-part='mask']", 60, 12);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const { classList } = this.thing;
		const mask = this.#mask;
		classList.add("known");
		switch (deed) {
		case Deed.stare:
			sound.play(Tone.hoot, 1);
			mask.squash(-2.5);
			particles.burst(new DOMPoint(256, 432), Bit.snow, 6);
			return;
		case Deed.turn:
			sound.play(Tone.hoot, 0.8);
			mask.turn(180);
			await Promise.asTimeout(1500);
			sound.play(Tone.hoot, 1.2);
			mask.turn(360);
			await Promise.asTimeout(900);
			return mask.turn(0);
		default: {
			sound.play(Tone.hoot, 0.7);
			classList.add("flying");
			const gFlier = this.part("g[data-part='flier']");
			await gFlier.animate([{ translate: "0 0", scale: "1" }, { translate: "-20px -34px", scale: "1.25", offset: 0.15 }, { translate: "-120px -130px", scale: "1.1", offset: 0.4 }, { translate: "-40px -270px", scale: "0.8", offset: 0.65 }, { translate: "60px -330px", scale: "0.55", offset: 0.85 }, { translate: "190px -350px", scale: "0.4" }], { duration: 4600, easing: "ease-in-out" }).finished;
			classList.remove("known");
			await this.play(gFlier, [{ translate: "160px -120px", scale: "0.6" }, { translate: "0 0", scale: "1" }], 1700);
			classList.remove("flying");
		}
		}
	}
}
//#endregion
