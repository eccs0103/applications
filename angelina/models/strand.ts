"use strict";

import "adaptive-extender/core";
import { Spring } from "./spring.js";

const { abs, exp, max, sign } = Math;

//#region Strand
export class Strand {
	static #step: number = 1 / 240;
	static #reach: number = 20;
	#spots: readonly number[];
	#span: number;
	#sag: number;
	#drops: readonly Spring[];
	#tilts: readonly Spring[];
	#quiet: number = 0;

	constructor(spots: readonly number[], span: number, sag: number) {
		this.#spots = spots;
		this.#span = span;
		this.#sag = sag;
		this.#drops = Array.from(spots, unused => new Spring(420, 5));
		this.#tilts = Array.from(spots, unused => new Spring(64, 2.4));
	}

	get calm(): boolean {
		return this.#quiet > 0.4;
	}

	get count(): number {
		return this.#spots.length;
	}

	x(index: number): number {
		return this.#spots[index];
	}

	y(index: number): number {
		const span = this.#span;
		const part = this.#spots[index] % span / span;
		return 4 * this.#sag * part * (1 - part) + this.#drops[index].value;
	}

	tilt(index: number): number {
		return this.#tilts[index].value;
	}

	hit(place: number, force: number): void {
		this.#quiet = 0;
		for (const [index, spot] of this.#spots.entries()) {
			const share = force * exp(-(((spot - place) / Strand.#reach) ** 2));
			this.#drops[index].push(share);
			this.#tilts[index].push((sign(spot - place) || 0.6) * share * 1.6);
		}
	}

	update(seconds: number): void {
		const step = Strand.#step;
		for (let time = 0; time < seconds; time += step) this.#advance();
		let peak = 0;
		for (const { value } of this.#drops) peak = max(peak, abs(value) * 6);
		for (const { value } of this.#tilts) peak = max(peak, abs(value));
		if (peak < 0.3) this.#quiet += seconds;
		else this.#quiet = 0;
	}

	#advance(): void {
		const step = Strand.#step;
		const drops = this.#drops;
		const tilts = this.#tilts;
		for (let index = 0; index < drops.length; index++) {
			const before = drops.at(index - 1);
			const left = index === 0 || before === undefined ? 0 : before.value;
			const right = index === drops.length - 1 ? 0 : drops[index + 1].value;
			drops[index].target = (left + right) * 0.48;
			tilts[index].target = (left - right) * 2.4;
		}
		for (const drop of drops) drop.update(step);
		for (const tilt of tilts) tilt.update(step);
	}
}
//#endregion
