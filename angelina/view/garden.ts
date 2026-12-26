"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Deed } from "../models/yard.js";
import { Actor, type Joint, type Stage } from "./actor.js";
import { Glow } from "./light.js";
import { Bit } from "./particles.js";
import { Tone } from "./sound.js";

const random = Random.global;

//#region Hill
export class Hill extends Actor {
	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
	}

	async act(deed: Deed, { x, y }: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		sound.play(Tone.crunch, 1.2);
		const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
		circle.setAttribute("r", "7");
		circle.classList.add("roller");
		this.thing.appendChild(circle);
		const side = random.boolean() ? 1 : -1;
		const depth = random.number(34, 58);
		const frames = Array.from({ length: 9 }, (unused, index): Keyframe => {
			const part = index / 8;
			return { transform: `translate(${x + side * 46 * part}px, ${y + depth * part ** 1.6 - (index % 2) * 3}px) rotate(${side * 500 * part}deg) scale(${0.5 + part * 1.3})` };
		});
		await circle.animate(frames, { duration: 1100, easing: "ease-in", fill: "both" }).finished;
		circle.remove();
		sound.play(Tone.splat, 0.8);
		particles.burst(new DOMPoint(x + side * 46, y + depth), Bit.snow, 12);
	}
}
//#endregion

//#region Chapel
export class Chapel extends Actor {
	#bell: Joint;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#bell = this.joint("g[data-part='bell']", 46, 0.9);
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const { sound, light, particles } = this.stage;
		light.turn(Glow.chapel, 1);
		this.#bell.swing(x < 137 ? 330 : -330);
		for (let count = 0; count < 3; count++) {
			sound.play(Tone.bell, 1 - count * 0.02);
			particles.float(new DOMPoint(137, 356), Bit.star, new DOMPoint(count % 2 === 0 ? -26 : 26, -44));
			await Promise.asTimeout(1250);
		}
		await Promise.asTimeout(2600);
		light.turn(Glow.chapel, 0);
	}
}
//#endregion

//#region Lantern
export class Lantern extends Actor {
	#lantern: Joint;
	#angle: number = 0;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#lantern = this.joint("g[data-part='lantern']", 34, 1.1);
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const { sound, light } = this.stage;
		const { classList } = this.thing;
		this.#lantern.swing(x < 160 ? -210 : 210);
		sound.play(Tone.glass, 0.7);
		const levels = deed === Deed.dim ? [0.3, 0.9, 0.15, 0.6, 0] : [0.5, 0.1, 1.5, 1];
		for (const level of levels) {
			classList.toggle("off", level < 0.2);
			light.jolt(Glow.lamp, level);
			light.turn(Glow.lamp, level);
			await Promise.asTimeout(80);
		}
		sound.play(Tone.click, deed === Deed.dim ? 0.7 : 1.3);
	}

	point(spot: boolean): void {
		this.#lantern.turn(spot ? 24 : 0);
	}

	update(seconds: number): void {
		super.update(seconds);
		const { angle } = this.#lantern;
		if (angle === this.#angle) return;
		this.#angle = angle;
		this.stage.light.swing(angle);
	}
}
//#endregion

//#region Tree
export class Tree extends Actor {
	#trunk: Joint;
	#boughs: Joint[] = [];
	#dance: number = 0;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#trunk = this.joint("g[data-part='trunk']", 90, 3.4);
		const boughs = this.#boughs;
		for (const selector of ["g[data-part='trunk'] > g > g[data-part='bough']", "g[data-part='bough'] g[data-part='bough']", "g[data-part='bough'] g[data-part='bough'] g[data-part='bough']"]) boughs.push(this.joint(selector, 70 - boughs.length * 14, 2.6));
	}

	hang(count: number): void {
		for (const element of this.thing.querySelectorAll("use.toy")) element.classList.toggle("shown", Number(element.getAttribute("data-toy")) <= count);
	}

	#bend(speed: number): void {
		this.#trunk.swing(speed * 0.4);
		for (const [index, bough] of this.#boughs.entries()) {
			bough.swing(speed * (0.6 + index * 0.35));
			bough.squash(0.9);
		}
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const { sound, light, particles } = this.stage;
		const { classList, dataset } = this.thing;
		this.#bend(x < 256 ? 70 : -70);
		switch (deed) {
		case Deed.shed: return this.#shed();
		case Deed.flicker:
			for (let count = 0; count < 5; count++) {
				classList.toggle("strung", count % 2 === 0);
				light.turn(Glow.tree, count % 2 === 0 ? 0.6 : 0);
				sound.play(Tone.click, 1 + count * 0.1);
				await Promise.asTimeout(90 + count * 25);
			}
			classList.remove("strung");
			light.turn(Glow.tree, 0);
			return;
		case Deed.glow: {
			classList.add("strung");
			light.turn(Glow.tree, 1);
			sound.play(Tone.jingle, 1);
			await Promise.asTimeout(260);
			classList.add("crowned");
			sound.play(Tone.sparkle, 1.3);
			particles.burst(new DOMPoint(256, 330), Bit.star, 14);
			await this.play(this.part("g.summit"), [{ scale: "0", rotate: "-220deg" }, { scale: "1.5", rotate: "20deg", offset: 0.5 }, { scale: "0.85", rotate: "-8deg", offset: 0.75 }, { scale: "1", rotate: "0deg" }], 800);
			return;
		}
		default:
			this.#dance = (this.#dance + 1) % 4;
			dataset.dance = String(this.#dance);
			sound.play(Tone.jingle, 1 + this.#dance * 0.12);
			await Promise.asTimeout(330);
			this.#bend(x < 256 ? -60 : 60);
			await Promise.asTimeout(330);
			this.#bend(x < 256 ? 40 : -40);
		}
	}

	async #shed(): Promise<void> {
		const { sound, particles } = this.stage;
		const loads = Array.from(this.thing.querySelectorAll("path.load")).toReversed();
		await Promise.all(loads.map(async (path, index) => {
			await Promise.asTimeout(index * 150);
			sound.play(Tone.slide, 1.4 - index * 0.2);
			await path.animate([{ translate: "0 0", scale: "1 1", opacity: 1 }, { translate: "0 10px", scale: "1.08 0.9", opacity: 1, offset: 0.3 }, { translate: "0 74px", scale: "1.2 0.5", opacity: 0 }], { duration: 640, easing: "ease-in" }).finished;
			path.classList.add("gone");
			particles.burst(new DOMPoint(236 + index * 20, 500), Bit.snow, 9);
			sound.play(Tone.splat, 0.8 + index * 0.1);
		}));
	}

	admire(): void {
		this.#bend(random.boolean() ? 50 : -50);
	}
}
//#endregion

//#region Snowman
export class Snowman extends Actor {
	#jelly: Joint;
	#skull: Joint;
	#topper: Joint;
	#left: Joint;
	#right: Joint;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#jelly = this.joint("g[data-part='jelly']", 130, 3.4);
		this.#skull = this.joint("g[data-part='skull']", 150, 5);
		this.#topper = this.joint("g[data-part='topper']", 120, 5);
		this.#left = this.joint("g[data-part='twig'].left", 90, 3);
		this.#right = this.joint("g[data-part='twig'].right", 90, 3);
		this.look("calm");
	}

	#wave(speed: number): void {
		this.#left.swing(speed);
		this.#right.swing(-speed);
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const side = x < 314 ? 1 : -1;
		switch (deed) {
		case Deed.doff: return this.#doff(side);
		case Deed.flinch: return this.#flinch(side);
		case Deed.sneeze: return this.#sneeze();
		case Deed.behead: return this.#behead();
		case Deed.jiggle:
			this.stage.sound.play(Tone.pop, 0.6);
			this.#jelly.squash(3.4);
			this.#jelly.swing(side * 60);
			this.#wave(260);
			this.look("wow");
			await Promise.asTimeout(1100);
			return this.look("calm");
		case Deed.giggle: return this.#giggle();
		default: return this.#swell();
		}
	}

	async #doff(side: number): Promise<void> {
		const { sound, particles } = this.stage;
		const left = this.#left;
		const right = this.#right;
		const jelly = this.#jelly;
		sound.play(Tone.pop, 1.2);
		this.look("wow");
		left.turn(-55);
		right.turn(55);
		await this.play(this.part("g[data-part='topper']"), [{ translate: "0 0", rotate: "0deg" }, { translate: `${side * 18}px -84px`, rotate: `${side * 260}deg`, offset: 0.45 }, { translate: "0 -30px", rotate: `${side * 620}deg`, offset: 0.8, easing: "ease-in" }, { translate: "0 0", rotate: `${side * 720}deg` }], 1150);
		sound.play(Tone.click, 0.9);
		this.#skull.squash(3);
		this.#topper.squash(2);
		left.turn(0);
		right.turn(0);
		particles.burst(new DOMPoint(314, 440), Bit.snow, 6);
		this.look("glad");
		jelly.turn(-13);
		await Promise.asTimeout(620);
		jelly.turn(0);
		await Promise.asTimeout(900);
		this.look("calm");
	}

	async #flinch(side: number): Promise<void> {
		const { sound, particles } = this.stage;
		const skull = this.#skull;
		const gMess = this.part("g.mess");
		gMess.classList.add("shown");
		this.look("shut");
		skull.swing(side * 190);
		await Promise.asTimeout(750);
		sound.play(Tone.cloth, 1.3);
		for (let count = 0; count < 4; count++) {
			skull.swing(count % 2 === 0 ? 300 : -300);
			await Promise.asTimeout(110);
		}
		gMess.classList.remove("shown");
		particles.burst(new DOMPoint(314, 456), Bit.snow, 12);
		this.look("calm");
	}

	async #sneeze(): Promise<void> {
		const { sound, particles } = this.stage;
		const skull = this.#skull;
		const jelly = this.#jelly;
		const gCarrot = this.part("g[data-part='carrot']");
		this.look("shut");
		for (let count = 0; count < 3; count++) {
			skull.turn(-6 - count * 5);
			jelly.swell(0.04 * (count + 1));
			void this.play(gCarrot, [{ rotate: "0deg" }, { rotate: "-12deg" }, { rotate: "9deg" }, { rotate: "0deg" }], 200);
			await Promise.asTimeout(260);
		}
		sound.play(Tone.puff, 1.6);
		skull.turn(0);
		skull.swing(330);
		jelly.swell(0);
		this.#wave(420);
		this.look("wow");
		particles.burst(new DOMPoint(336, 460), Bit.snow, 10);
		await this.play(gCarrot, [{ translate: "0 0", rotate: "0deg" }, { translate: "34px -26px", rotate: "200deg", offset: 0.35 }, { translate: "46px 8px", rotate: "420deg", offset: 0.55 }, { translate: "20px -34px", rotate: "560deg", offset: 0.8 }, { translate: "0 0", rotate: "720deg" }], 1300);
		sound.play(Tone.pop, 1.5);
		skull.squash(1.4);
		this.look("glad");
		await Promise.asTimeout(700);
		this.look("calm");
	}

	async #behead(): Promise<void> {
		const { sound, particles } = this.stage;
		const left = this.#left;
		const right = this.#right;
		const jelly = this.#jelly;
		const gSkull = this.part("g[data-part='skull']");
		sound.play(Tone.pop, 0.8);
		this.look("wow");
		left.turn(-70);
		right.turn(70);
		const fall = gSkull.animate([{ translate: "0 0", rotate: "0deg" }, { translate: "-14px -20px", rotate: "-40deg", offset: 0.2 }, { translate: "-44px 72px", rotate: "-200deg", offset: 0.5, easing: "ease-out" }, { translate: "-54px 60px", rotate: "-270deg", offset: 0.6, easing: "ease-in" }, { translate: "-66px 74px", rotate: "-360deg", offset: 0.75 }, { translate: "-72px 74px", rotate: "-378deg", offset: 0.88 }, { translate: "-70px 74px", rotate: "-370deg" }], { duration: 1200, fill: "forwards" });
		await Promise.asTimeout(600);
		particles.burst(new DOMPoint(268, 548), Bit.snow, 10);
		sound.play(Tone.splat, 0.7);
		await fall.finished;
		for (let count = 0; count < 4; count++) {
			this.#wave(count % 2 === 0 ? 380 : -380);
			await Promise.asTimeout(170);
		}
		jelly.turn(-17);
		await Promise.asTimeout(420);
		sound.play(Tone.slide, 1.6);
		const back = gSkull.animate([{ translate: "-70px 74px", rotate: "-370deg" }, { translate: "-34px -48px", rotate: "-180deg", offset: 0.6 }, { translate: "0 0", rotate: "0deg" }], { duration: 560, easing: "ease-in", fill: "forwards" });
		jelly.turn(0);
		await back.finished;
		fall.cancel();
		back.cancel();
		sound.play(Tone.pop, 1.1);
		jelly.squash(2.4);
		this.#skull.squash(3);
		left.turn(0);
		right.turn(0);
		this.look("glad");
		await Promise.asTimeout(1000);
		this.look("calm");
	}

	async #giggle(): Promise<void> {
		const { sound } = this.stage;
		const jelly = this.#jelly;
		sound.play(Tone.giggle, 0.8);
		this.look("glad");
		for (let count = 0; count < 7; count++) {
			jelly.swing(count % 2 === 0 ? 70 : -70);
			jelly.squash(1.1);
			this.#wave(count % 2 === 0 ? 260 : -260);
			await Promise.asTimeout(125);
		}
		await Promise.asTimeout(500);
		this.look("calm");
	}

	async #swell(): Promise<void> {
		const { sound, particles } = this.stage;
		const jelly = this.#jelly;
		this.look("wow");
		jelly.swell(-0.3);
		sound.play(Tone.crunch, 0.6);
		await Promise.asTimeout(900);
		this.look("shut");
		jelly.swell(0.16);
		await Promise.asTimeout(420);
		jelly.swell(0);
		sound.play(Tone.puff, 0.9);
		for (const x of [288, 314, 340]) particles.burst(new DOMPoint(x, 510), Bit.snow, 9);
		this.look("glad");
		await Promise.asTimeout(800);
		this.look("calm");
	}

	admire(): void {
		this.look("glad");
		this.#jelly.squash(2);
		this.#wave(420);
		void this.#relax();
	}

	async #relax(): Promise<void> {
		await Promise.asTimeout(1600);
		this.look("calm");
	}
}
//#endregion

//#region Shell
export class Shell extends Actor {
	#lid: Joint;
	#gTide: SVGGElement;

	constructor(gThing: SVGGElement, stage: Stage, gTide: SVGGElement) {
		super(gThing, stage);
		this.#lid = this.joint("g[data-part='lid']", 90, 6);
		this.#gTide = gTide;
		this.show("g.crust", true);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const lid = this.#lid;
		const gSeabed = this.part("g[data-part='seabed']");
		const heart = new DOMPoint(32, 606);
		switch (deed) {
		case Deed.dig:
			this.show("g.crust", false);
			this.show("g.silt", true);
			particles.burst(heart, Bit.snow, 14);
			sound.play(Tone.crunch, 0.8);
			await Promise.asTimeout(300);
			sound.play(Tone.wave, 1.6);
			particles.burst(heart, Bit.drop, 5);
			return;
		case Deed.glint:
			this.show("g.silt", false);
			particles.burst(heart, Bit.snow, 10);
			sound.play(Tone.wave, 1.3);
			await this.play(gSeabed, [{ rotate: "0deg" }, { rotate: "-9deg" }, { rotate: "8deg" }, { rotate: "-5deg" }, { rotate: "0deg" }], 700);
			particles.burst(heart, Bit.star, 7);
			return;
		case Deed.surge:
			lid.turn(-62);
			sound.play(Tone.creak, 1.6);
			await Promise.asTimeout(420);
			particles.burst(heart, Bit.star, 12);
			return this.#wash(1);
		default:
			lid.turn(-20);
			await Promise.asTimeout(200);
			lid.turn(-62);
			return this.#wash(0.55);
		}
	}

	async #foam(): Promise<void> {
		const { particles } = this.stage;
		await Promise.asTimeout(620);
		for (const x of [70, 105, 140]) particles.burst(new DOMPoint(x, 596), Bit.drop, 6);
	}

	async #wash(size: number): Promise<void> {
		const { sound } = this.stage;
		const gTide = this.#gTide;
		sound.play(Tone.wave, 1.4 - size * 0.4);
		gTide.classList.add("shown");
		void this.#foam();
		await this.play(gTide, [{ scale: "0.05 0.1", translate: "0 6px", opacity: 0.9 }, { scale: `${0.8 * size} ${1.5 * size}`, translate: "0 0", offset: 0.35 }, { scale: `${1.15 * size} ${1.05 * size}`, translate: "14px 0", offset: 0.55 }, { scale: `${size} ${0.55 * size}`, translate: "8px 2px", opacity: 0.9, offset: 0.75 }, { scale: "0.2 0.05", translate: "0 6px", opacity: 0 }], 2000);
		gTide.classList.remove("shown");
	}
}
//#endregion

//#region Box
export class Box extends Actor {
	#lid: Joint;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#lid = this.joint("g[data-part='lid']", 80, 5);
		this.show("g.crust", true);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, light, particles } = this.stage;
		const lid = this.#lid;
		const gCrate = this.part("g[data-part='crate']");
		const heart = new DOMPoint(298, 612);
		switch (deed) {
		case Deed.brush:
			this.show("g.crust", false);
			this.show("g.silt", true);
			sound.play(Tone.crunch, 1);
			return particles.burst(heart, Bit.snow, 14);
		case Deed.unwrap:
			this.show("g.silt", false);
			particles.burst(heart, Bit.snow, 10);
			for (let count = 0; count < 3; count++) {
				sound.play(Tone.knock, 1.4 + count * 0.1);
				lid.swing(-90);
				await this.play(gCrate, [{ translate: "0 0", rotate: "0deg" }, { translate: "0 -7px", rotate: count % 2 === 0 ? "5deg" : "-5deg" }, { translate: "0 0", rotate: "0deg" }], 240);
			}
			return;
		default:
			sound.play(Tone.cloth, 1.2);
			await this.play(gCrate, [{ scale: "1 1" }, { scale: "1.12 0.82" }, { scale: "0.94 1.12" }, { scale: "1 1" }], 420);
			this.thing.classList.add("open");
			lid.turn(-112);
			sound.play(Tone.sparkle, 1);
			light.turn(Glow.box, 1);
			particles.burst(new DOMPoint(298, 596), Bit.confetti, 18);
			await Promise.asTimeout(800);
		}
	}

	close(): void {
		this.#lid.turn(0);
		this.thing.classList.remove("open");
		const { light, sound } = this.stage;
		light.turn(Glow.box, 0);
		sound.play(Tone.click, 0.8);
	}
}
//#endregion
