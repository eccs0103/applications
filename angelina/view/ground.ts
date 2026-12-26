"use strict";

import "adaptive-extender/web";
import { Snowfield, type Pile } from "../models/snowfield.js";
import { type Deed } from "../models/yard.js";
import { Actor, Joint, type Stage } from "./actor.js";
import { Bit } from "./particles.js";
import { Tone } from "./sound.js";

//#region Ground
class Sprout {
	#gPile: SVGGElement;
	#joint: Joint;

	constructor(gPile: SVGGElement) {
		this.#gPile = gPile;
		this.#joint = new Joint(gPile.getElement(SVGGElement, "g[data-part='lump']"), 190, 9);
	}

	grow(size: number): void {
		for (const element of this.#gPile.querySelectorAll("[data-look]")) element.classList.toggle("shown", element.getAttribute("data-look") === String(size));
		this.#joint.squash(3.4);
	}

	tickle(speed: number): void {
		const joint = this.#joint;
		joint.swing(speed);
		joint.squash(2);
	}

	async leave(): Promise<void> {
		const gPile = this.#gPile;
		await gPile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900 }).finished;
		gPile.remove();
	}

	update(seconds: number): void {
		this.#joint.update(seconds);
	}
}

export class Ground extends Actor {
	#field: Snowfield = new Snowfield();
	#sprouts: Map<Pile, Sprout> = new Map();
	#hosts: readonly SVGGElement[];
	#gSprout: SVGGElement;

	constructor(gThing: SVGGElement, stage: Stage, svgYard: SVGSVGElement) {
		super(gThing, stage);
		this.#gSprout = svgYard.getElement(SVGGElement, "g#sprout");
		this.#hosts = Array.from(svgYard.querySelectorAll<SVGGElement>("g[data-part='piles']"));
	}

	#host(y: number): SVGGElement {
		const host = this.#hosts.find(gPiles => Number(gPiles.getAttribute("data-depth")) > y);
		if (host === undefined) throw new RangeError(`No place for a pile at ${y}`);
		return host;
	}

	#sprout(pile: Pile): Sprout {
		const sprouts = this.#sprouts;
		const known = sprouts.get(pile);
		if (known !== undefined) return known;
		const gPile = this.#gSprout.cloneNode(true);
		if (!(gPile instanceof SVGGElement)) throw new TypeError("The pile is not a group");
		gPile.removeAttribute("id");
		const { x, y } = pile;
		gPile.setAttribute("transform", `translate(${x} ${y + 6}) scale(${(0.75 + (y - 480) / 400).toFixed(2)})`);
		this.#host(y).appendChild(gPile);
		const sprout = new Sprout(gPile);
		sprouts.set(pile, sprout);
		return sprout;
	}

	async act(deed: Deed, point: DOMPoint): Promise<void> {
		void this.heap(point);
	}

	heap({ x, y }: DOMPoint): Pile {
		const { sound, particles } = this.stage;
		const field = this.#field;
		const pile = field.add(x, y);
		const sprout = this.#sprout(pile);
		const { size, tickled } = pile;
		for (const [old, gone] of this.#sprouts) {
			if (field.piles.includes(old)) continue;
			this.#sprouts.delete(old);
			void gone.leave();
		}
		if (tickled) {
			sound.play(Tone.giggle, 1.5);
			sprout.tickle(x < pile.x ? 200 : -200);
			particles.float(new DOMPoint(pile.x, pile.y - 46), Bit.note, new DOMPoint(18, -46));
			return pile;
		}
		sound.play(Tone.crunch, 0.8 + size * 0.1);
		sprout.grow(size);
		particles.burst(new DOMPoint(x, y), Bit.snow, 6);
		if (pile.finished) {
			sound.play(Tone.pop, 1.3);
			particles.burst(new DOMPoint(pile.x, pile.y - 30), Bit.confetti, 16);
		}
		return pile;
	}

	admire(): void {
		for (const sprout of this.#sprouts.values()) sprout.tickle(160);
	}

	update(seconds: number): void {
		super.update(seconds);
		for (const sprout of this.#sprouts.values()) sprout.update(seconds);
	}
}
//#endregion
