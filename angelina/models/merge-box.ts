"use strict";

import "adaptive-extender/core";
import { type Random } from "adaptive-extender/core";

const { min, max } = Math;

//#region Merge box
export class MergeBox {
	static #radii: readonly number[] = Object.freeze([13, 17, 22, 27, 33, 40, 48, 57, 67, 78, 90]);
	static #width: number = 340;
	static #height: number = 420;
	static #line: number = 14;
	static #picks: number = 5;
	static #snacks: number = 3;
	static #crowd: number = 45;
	static #patience: number = 3;
	static #pause: number = 1.2;
	#random: Random;
	#held: number;
	#next: number;
	#best: number;
	#chain: number = 0;
	#longest: number = 0;
	#calm: number = Infinity;
	#over: number = 0;

	constructor(random: Random, best: number) {
		this.#random = random;
		this.#best = best;
		this.#held = 1;
		this.#next = 1;
		if (best === 0) return;
		this.#held = this.#pick();
		this.#next = this.#pick();
	}

	static get star(): number {
		return MergeBox.#radii.length;
	}

	static get width(): number {
		return MergeBox.#width;
	}

	static get height(): number {
		return MergeBox.#height;
	}

	static get line(): number {
		return MergeBox.#line;
	}

	static radius(tier: number): number {
		const radius = MergeBox.#radii.at(tier - 1);
		if (tier < 1 || radius === undefined) throw new RangeError(`There is no toy of tier ${tier}`);
		return radius;
	}

	static fit(x: number, tier: number): number {
		const radius = MergeBox.radius(tier);
		return x.clamp(radius, MergeBox.#width - radius);
	}

	get held(): number {
		return this.#held;
	}

	get next(): number {
		return this.#next;
	}

	get best(): number {
		return this.#best;
	}

	get chain(): number {
		return this.#chain;
	}

	get longest(): number {
		return this.#longest;
	}

	get alarm(): number {
		return this.#over / MergeBox.#patience;
	}

	#pick(): number {
		const picks = MergeBox.#picks;
		const next = this.#next;
		const tier = this.#random.integer(1, picks);
		if (tier !== next || next !== this.#held) return tier;
		return tier % picks + 1;
	}

	take(): number {
		const tier = this.#held;
		const next = this.#pick();
		this.#held = this.#next;
		this.#next = next;
		this.#best = max(this.#best, tier);
		return tier;
	}

	merge(tier: number): number {
		if (tier >= MergeBox.star) throw new RangeError("Nothing is bigger than the star");
		const result = tier + 1;
		const chain = this.#calm > MergeBox.#pause ? 1 : this.#chain + 1;
		this.#calm = 0;
		this.#chain = chain;
		this.#longest = max(this.#longest, chain);
		this.#best = max(this.#best, result);
		return result;
	}

	update(seconds: number, top: number, count: number): boolean {
		this.#calm += seconds;
		if (top >= MergeBox.#line && count < MergeBox.#crowd) {
			this.#over = max(0, this.#over - seconds * 2);
			return false;
		}
		this.#over += seconds;
		if (this.#over < MergeBox.#patience) return false;
		this.#over = 0;
		return true;
	}

	static snack(tiers: Iterable<number>): number {
		let smallest = MergeBox.star;
		for (const tier of tiers) smallest = min(smallest, tier);
		return max(MergeBox.#snacks, smallest);
	}
}
//#endregion
