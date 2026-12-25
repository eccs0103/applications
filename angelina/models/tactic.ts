"use strict";

import "adaptive-extender/core";
import { MergeBox } from "./merge-box.js";

const { abs, sqrt } = Math;

//#region Tactic
export interface Resting {
	tier: number;
	x: number;
	y: number;
}

export class Tactic {
	static #step: number = 4;
	#toys: readonly Resting[];

	constructor(toys: readonly Resting[]) {
		this.#toys = toys;
	}

	#rate(x: number, tier: number): number {
		const radius = MergeBox.radius(tier);
		let y = MergeBox.height - radius;
		let floor: Resting | null = null;
		for (const toy of this.#toys) {
			const reach = MergeBox.radius(toy.tier) + radius;
			const gap = abs(toy.x - x);
			if (gap >= reach) continue;
			const place = toy.y - sqrt(reach * reach - gap * gap);
			if (place >= y) continue;
			y = place;
			floor = toy;
		}
		const corner = (x - radius) / MergeBox.width;
		const depth = y / MergeBox.height;
		if (floor === null) return depth * 6 - corner * tier * 0.4;
		const gap = floor.tier - tier;
		if (gap === 0) return 20 + tier + depth * 4 - abs(floor.x - x) / radius;
		const burden = gap > 0 ? gap * 0.6 : 3 - gap;
		return depth * 6 - burden - corner * tier * 0.4;
	}

	place(tier: number): number {
		const radius = MergeBox.radius(tier);
		let best = radius;
		let record = -Infinity;
		for (let x = radius; x <= MergeBox.width - radius; x += Tactic.#step) {
			const rate = this.#rate(x, tier);
			if (rate <= record) continue;
			record = rate;
			best = x;
		}
		return best;
	}
}
//#endregion
