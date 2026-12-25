"use strict";

import "adaptive-extender/web";
import { Deed } from "../models/yard.js";
import { Actor, type Joint, type Stage } from "./actor.js";
import { Glow } from "./light.js";
import { Bit } from "./particles.js";
import { Tone } from "./sound.js";

//#region Sky
export class Sky extends Actor {
	static #star: string = "M0 -8L2.4 -3L7.600 -2.500L3.800 1.200L4.700 6.500L0 4L-4.700 6.500L-3.800 1.200L-7.600 -2.500L-2.400 -3Z";
	#lit: number = 0;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		switch (deed) {
		case Deed.star: return this.#wish(point);
		case Deed.comet:
			this.#wish(point);
			return this.#comet();
		case Deed.trace: return this.#trace();
		case Deed.prowl: return this.#prowl();
		default: return this.#purr();
		}
	}

	#wish({ x, y }: DOMPoint): void {
		const { sound, particles } = this.stage;
		sound.play(Tone.sparkle, 0.9 + (300 - y) / 600);
		particles.burst(new DOMPoint(x, y), Bit.star, 6);
		const gWishes = this.part("g#wishes");
		const gPlace = document.createElementNS("http://www.w3.org/2000/svg", "g");
		gPlace.setAttribute("transform", `translate(${x} ${y})`);
		const pathStar = document.createElementNS("http://www.w3.org/2000/svg", "path");
		pathStar.setAttribute("d", Sky.#star);
		pathStar.classList.add("wish");
		gPlace.appendChild(pathStar);
		gWishes.appendChild(gPlace);
		if (gWishes.children.length > 14) gWishes.firstElementChild?.remove();
	}

	async #comet(): Promise<void> {
		const { sound, light } = this.stage;
		sound.play(Tone.sparkle, 1.6);
		light.jolt(Glow.flash, 0.7);
		const gComet = this.part("g#comet");
		gComet.classList.add("shown");
		await this.play(gComet, [{ transform: "translate(460px, -90px) scale(0.4)", opacity: 0 }, { transform: "translate(230px, 70px) scale(1.1)", opacity: 1, offset: 0.4 }, { transform: "translate(-160px, 270px) scale(0.5)", opacity: 0 }], 1700);
		gComet.classList.remove("shown");
	}

	async #trace(): Promise<void> {
		const { sound, particles } = this.stage;
		const gNode = Array.from(this.thing.querySelectorAll("g.node"))[this.#lit];
		if (!(gNode instanceof SVGGElement)) return;
		this.#lit++;
		sound.play(Tone.sparkle, 0.8 + this.#lit * 0.1);
		const { x, y, width, height } = gNode.getBBox();
		const matrix = gNode.getCTM();
		const host = this.part("g#beast").getCTM();
		gNode.classList.add("lit");
		if (matrix === null || host === null) return;
		particles.burst(new DOMPoint(x + width / 2, y + height / 2).matrixTransform(host.inverse().multiply(matrix)), Bit.star, 7);
	}

	async #prowl(): Promise<void> {
		const { sound, light } = this.stage;
		const gBeast = this.part("g#beast");
		for (const gNode of gBeast.querySelectorAll("g.node")) gNode.classList.add("lit");
		gBeast.classList.add("whole");
		sound.play(Tone.sparkle, 2);
		await Promise.asTimeout(1300);
		gBeast.classList.add("awake");
		light.jolt(Glow.flash, 0.5);
		sound.play(Tone.meow, 0.6);
		await this.play(gBeast, [{ transform: "none" }, { transform: "translate(0, -10px) scale(1, 1.05)" }, { transform: "translate(34px, 0) rotate(3deg)" }, { transform: "translate(66px, -9px) rotate(-3deg)" }, { transform: "translate(96px, 0) rotate(3deg)" }, { transform: "translate(66px, -9px) rotate(-3deg)" }, { transform: "translate(34px, 0) rotate(3deg)" }, { transform: "translate(0, -8px)" }, { transform: "none" }], 5600);
	}

	async #purr(): Promise<void> {
		this.stage.sound.play(Tone.purr, 0.8);
		await this.play(this.part("g#beast"), [{ transform: "none" }, { transform: "translate(0, 6px) scale(1.04, 0.95)" }, { transform: "translate(0, -8px) scale(0.98, 1.05)" }, { transform: "none" }], 900);
	}
}
//#endregion

//#region Moon
export class Moon extends Actor {
	#ball: Joint;
	#gCloud: SVGGElement;

	constructor(gThing: SVGGElement, stage: Stage, gCloud: SVGGElement) {
		super(gThing, stage);
		this.#ball = this.joint("g[data-part='ball']", 70, 4);
		this.#gCloud = gCloud;
		this.look("asleep");
	}

	async act(deed: Deed, { x }: DOMPoint): Promise<void> {
		const { sound, light, particles } = this.stage;
		const ball = this.#ball;
		const gCloud = this.#gCloud;
		ball.swing(x < 284 ? 190 : -190);
		switch (deed) {
		case Deed.peek:
			this.look("wow");
			await Promise.asTimeout(420);
			sound.play(Tone.yawn, 1.2);
			ball.squash(1.4);
			return this.look("peek");
		case Deed.grumble:
			this.look("cross");
			sound.play(Tone.yawn, 0.7);
			ball.squash(2.2);
			light.jolt(Glow.moon, 1.35);
			return;
		case Deed.shades: {
			const gShades = this.part("g.shades");
			gShades.classList.add("shown");
			this.look("cool");
			await this.play(gShades, [{ translate: "0 -90px", rotate: "-40deg", easing: "ease-in" }, { translate: "0 0", rotate: "0deg", offset: 0.55 }, { translate: "0 -9px", rotate: "6deg", offset: 0.75 }, { translate: "0 0", rotate: "0deg" }], 720);
			ball.squash(1.8);
			sound.play(Tone.click, 1);
			particles.burst(this.center, Bit.star, 12);
			return;
		}
		case Deed.hide:
			sound.play(Tone.cloth, 0.7);
			gCloud.classList.add("shown");
			light.turn(Glow.moon, 0);
			this.thing.classList.add("covered");
			await this.play(gCloud, [{ translate: "190px 20px" }, { translate: "-14px 0", offset: 0.75 }, { translate: "0 0" }], 1100);
			return this.look("asleep");
		default:
			sound.play(Tone.puff, 0.8);
			light.turn(Glow.moon, 1);
			this.thing.classList.remove("covered");
			this.show("g.shades", false);
			this.look("wow");
			await this.play(gCloud, [{ translate: "0 0", scale: "1" }, { translate: "20px 0", scale: "0.9 1.1", offset: 0.2 }, { translate: "-420px -30px", scale: "1.2 0.8" }], 1300);
			gCloud.classList.remove("shown");
			await Promise.asTimeout(500);
			sound.play(Tone.yawn, 1);
			ball.squash(1.6);
			this.look("asleep");
		}
	}
}
//#endregion
