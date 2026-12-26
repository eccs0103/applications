"use strict";

import "adaptive-extender/web";
import { Deed } from "../models/yard.js";
import { Actor, type Joint, type Stage } from "./actor.js";
import { Glow } from "./light.js";
import { Bit } from "./particles.js";
import { Tone } from "./sound.js";

//#region Chimney
export class Chimney extends Actor {
	#stack: Joint;
	#plugged: boolean = false;
	#pause: number = 0;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#stack = this.joint("g[data-part='stack']", 160, 4);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const stack = this.#stack;
		const gPlug = this.part("g.plug");
		if (deed === Deed.plug) {
			this.#plugged = true;
			gPlug.classList.add("shown");
			sound.play(Tone.pop, 0.7);
			stack.squash(3);
			stack.swell(0.16);
			await this.play(gPlug, [{ translate: "0 -30px" }, { translate: "0 3px", offset: 0.6 }, { translate: "0 0" }], 360);
			for (let count = 0; count < 3 && this.#plugged; count++) {
				await Promise.asTimeout(700);
				if (this.#plugged) stack.swing(count % 2 === 0 ? 120 : -120);
			}
			return;
		}
		this.#plugged = false;
		stack.squash(2.4);
		await Promise.asTimeout(160);
		stack.swell(0);
		stack.squash(-4);
		sound.play(Tone.puff, 0.6);
		const mouth = new DOMPoint(93, 296);
		particles.burst(mouth, Bit.snow, 12);
		for (let count = 0; count < 4; count++) {
			particles.float(mouth, Bit.ring, new DOMPoint(12 + count * 7, -150));
			sound.play(Tone.puff, 1 + count * 0.15);
			stack.squash(1.2);
			await Promise.asTimeout(260);
		}
		await this.play(gPlug, [{ translate: "0 0", rotate: "0deg", opacity: 1 }, { translate: "30px -120px", rotate: "160deg", opacity: 1 }, { translate: "70px 60px", rotate: "300deg", opacity: 0 }], 900);
		gPlug.classList.remove("shown");
	}

	update(seconds: number): void {
		super.update(seconds);
		this.#pause -= seconds;
		if (this.#pause > 0) return;
		this.#pause = 0.75;
		if (this.#plugged) return;
		this.stage.particles.float(new DOMPoint(93, 294), Bit.smoke, new DOMPoint(26, -90));
	}
}
//#endregion

//#region Door
export class Door extends Actor {
	#leaf: Joint;
	#wreath: Joint;

	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
		this.#leaf = this.joint("g[data-part='leaf']", 320, 9);
		this.#wreath = this.joint("g[data-part='wreath']", 60, 2.4);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, light } = this.stage;
		const wreath = this.#wreath;
		const gHole = this.part("g.hole");
		wreath.swing(point.x < 79 ? 320 : -320);
		this.#leaf.squash(0.5);
		sound.play(Tone.knock, 1);
		switch (deed) {
		case Deed.knock:
			await Promise.asTimeout(190);
			wreath.swing(140);
			return sound.play(Tone.knock, 1.15);
		case Deed.stir:
			light.turn(Glow.door, 0.3);
			await Promise.asTimeout(420);
			sound.play(Tone.creak, 1.5);
			gHole.classList.add("shown");
			await this.play(gHole, [{ translate: "0 0" }, { translate: "-3px 0" }, { translate: "-3px 0" }, { translate: "3px 0" }, { translate: "3px 0" }, { translate: "0 0" }], 1500);
			return gHole.classList.remove("shown");
		default: return this.#answer();
		}
	}

	async #answer(): Promise<void> {
		const { sound, light } = this.stage;
		const gLeaf = this.part("g[data-part='leaf']");
		const gWreath = this.part("g[data-part='wreath']");
		const gLandlord = this.part("g#landlord");
		this.thing.classList.add("open");
		sound.play(Tone.creak, 1);
		light.turn(Glow.door, 1);
		gLandlord.classList.add("shown");
		void gLeaf.animate([{ scale: "1 1" }, { scale: "0.16 1.03", offset: 0.14 }, { scale: "0.22 1.02", offset: 0.2 }, { scale: "0.2 1.02", offset: 0.88 }, { scale: "1.04 1", offset: 0.97 }, { scale: "1 1" }], { duration: 4200 });
		void gWreath.animate([{ scale: "1 1", translate: "0 0" }, { scale: "0.16 1", translate: "-11px 0", offset: 0.14 }, { scale: "0.2 1", translate: "-10px 0", offset: 0.88 }, { scale: "1 1", translate: "0 0", offset: 0.97 }, { scale: "1 1" }], { duration: 4200 });
		const peek = this.play(gLandlord, [{ translate: "30px 0" }, { translate: "30px 0", offset: 0.12 }, { translate: "-2px 0", offset: 0.24 }, { translate: "0 0", offset: 0.4 }, { translate: "0 -4px", offset: 0.5 }, { translate: "0 0", offset: 0.56 }, { translate: "0 0", offset: 0.78 }, { translate: "30px 0", offset: 0.9 }, { translate: "30px 0" }], 4200);
		await Promise.asTimeout(1500);
		sound.play(Tone.meow, 0.7);
		await Promise.asTimeout(2300);
		light.turn(Glow.door, 0);
		await peek;
		sound.play(Tone.knock, 0.6);
		gLandlord.classList.remove("shown");
		this.thing.classList.remove("open");
		this.stage.particles.burst(new DOMPoint(79, 408), Bit.snow, 6);
	}

	settle(): void {
		this.stage.light.turn(Glow.door, 0);
	}
}
//#endregion

//#region Pane
export class Pane extends Actor {
	constructor(gThing: SVGGElement, stage: Stage) {
		super(gThing, stage);
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		const { sound, light, particles } = this.stage;
		const { classList } = this.thing;
		const gShadow = this.part("g#shadow");
		sound.play(Tone.glass, 1);
		switch (deed) {
		case Deed.wake:
			for (const level of [0.4, 0, 1]) {
				light.turn(Glow.window, level);
				classList.toggle("lit", level > 0);
				await Promise.asTimeout(110);
			}
			classList.add("parted");
			sound.play(Tone.cloth, 1.2);
			await this.play(gShadow, [{ translate: "34px 0" }, { translate: "22px -3px" }, { translate: "10px 0" }, { translate: "0 -3px" }, { translate: "0 0" }], 1100);
			return;
		case Deed.smear: {
			const gSmear = this.part("g#smear");
			gSmear.classList.add("shown");
			void this.play(gShadow, [{ translate: "0 0" }, { translate: "0 -9px", offset: 0.1 }, { translate: "0 0", offset: 0.2 }, { translate: "-10px 0" }, { translate: "0 0" }], 1500);
			sound.play(Tone.meow, 1.4);
			await this.play(gSmear, [{ translate: "0 0", scale: "1 1" }, { translate: "0 0", scale: "1 1", offset: 0.35 }, { translate: "0 5px", scale: "0.9 1.3", offset: 0.6 }, { translate: "0 14px", scale: "0.8 1", opacity: 1, offset: 0.9 }, { translate: "0 18px", scale: "0.9 0.2", opacity: 0 }], 1900);
			return gSmear.classList.remove("shown");
		}
		default:
			classList.remove("parted");
			sound.play(Tone.cloth, 0.8);
			particles.burst(point, Bit.snow, 5);
			await Promise.asTimeout(420);
			sound.play(Tone.click, 1);
			classList.remove("lit");
			light.turn(Glow.window, 0);
		}
	}
}
//#endregion

//#region Roof
export class Roof extends Actor {
	#gHeap: SVGGElement;

	constructor(gThing: SVGGElement, stage: Stage, gHeap: SVGGElement) {
		super(gThing, stage);
		this.#gHeap = gHeap;
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		if (deed === Deed.slide) return this.#slide();
		return this.#clatter(point);
	}

	async #slide(): Promise<void> {
		const { sound, particles } = this.stage;
		const gSheet = this.part("g#sheet");
		const gHeap = this.#gHeap;
		sound.play(Tone.creak, 0.7);
		await this.play(gSheet, [{ translate: "0 0" }, { translate: "0 3px" }, { translate: "0 2px" }, { translate: "0 6px" }], 420);
		sound.play(Tone.slide, 1);
		await gSheet.animate([{ translate: "0 6px", scale: "1 1", opacity: 1 }, { translate: "0 34px", scale: "1.06 0.8", opacity: 1, offset: 0.5 }, { translate: "0 128px", scale: "1.1 0.4", opacity: 0.9 }], { duration: 620, easing: "cubic-bezier(0.6, 0, 1, 0.7)" }).finished;
		gSheet.classList.add("gone");
		sound.play(Tone.splat, 0.5);
		for (const x of [14, 56, 98]) particles.burst(new DOMPoint(x, 486), Bit.snow, 10);
		gHeap.classList.add("shown");
		await this.play(gHeap, [{ scale: "0.7 0" }, { scale: "1.12 1.25", offset: 0.4 }, { scale: "0.97 0.9", offset: 0.7 }, { scale: "1 1" }], 480);
	}

	async #clatter({ x, y }: DOMPoint): Promise<void> {
		const { sound, particles } = this.stage;
		const side = x < 58 ? -1 : 1;
		const slope = 62 / 62;
		let x2 = x;
		let y2 = y;
		for (let count = 0; y2 < 382; count++) {
			sound.play(Tone.knock, 1.6 + count * 0.12);
			particles.burst(new DOMPoint(x2, y2), Bit.snow, 3);
			await Promise.asTimeout(130);
			x2 += side * 13;
			y2 += slope * 13;
		}
		await Promise.asTimeout(260);
		sound.play(Tone.splat, 1.2);
		particles.burst(new DOMPoint(x2 + side * 8, 488), Bit.snow, 6);
	}

	settle(): void {
		const gSheet = this.part("g#sheet");
		const gHeap = this.#gHeap;
		if (!gSheet.classList.contains("gone")) return;
		gSheet.classList.remove("gone");
		void this.play(gSheet, [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], 2400);
		void this.#melt(gHeap);
	}

	async #melt(gHeap: SVGGElement): Promise<void> {
		await this.play(gHeap, [{ scale: "1 1" }, { scale: "1.1 0" }], 2400);
		gHeap.classList.remove("shown");
	}
}
//#endregion
