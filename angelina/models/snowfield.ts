"use strict";

import "adaptive-extender/core";

const { abs } = Math;

//#region Snowfield
export class Pile {
	static #full: number = 6;
	#x: number;
	#y: number;
	#size: number = 0;
	#tickled: boolean = false;

	constructor(x: number, y: number) {
		this.#x = x;
		this.#y = y;
	}

	get x(): number {
		return this.#x;
	}

	get y(): number {
		return this.#y;
	}

	get size(): number {
		return this.#size;
	}

	get finished(): boolean {
		return this.#size === Pile.#full;
	}

	get tickled(): boolean {
		return this.#tickled;
	}

	holds(x: number, y: number): boolean {
		const size = this.#size;
		const y2 = this.#y;
		return abs(x - this.#x) < 18 + size * 2 && y > y2 - 16 - size * 7 && y < y2 + 16;
	}

	grow(): void {
		if (this.finished) {
			this.#tickled = true;
			return;
		}
		this.#size++;
	}
}

export class Snowfield {
	static #room: number = 6;
	#piles: Pile[] = [];

	get piles(): readonly Pile[] {
		return this.#piles;
	}

	add(x: number, y: number): Pile {
		const piles = this.#piles;
		let pile = piles.findLast(pile => pile.holds(x, y));
		if (pile === undefined) {
			pile = new Pile(x, y);
			piles.push(pile);
			if (piles.length > Snowfield.#room) piles.splice(this.#least(), 1);
		}
		pile.grow();
		return pile;
	}

	#least(): number {
		const piles = this.#piles;
		let result = 0;
		for (let index = 1; index < piles.length - 1; index++) {
			if (piles[index].size < piles[result].size) result = index;
		}
		return result;
	}
}
//#endregion
