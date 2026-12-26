"use strict";

import "adaptive-extender/core";

//#region Outline
export interface Bend {
	(x: number, y: number): readonly [number, number];
}

class Segment {
	#letter: string;
	#points: readonly (readonly [number, number])[];

	constructor(letter: string, points: readonly (readonly [number, number])[]) {
		this.#letter = letter;
		this.#points = points;
	}

	bend(bend: Bend): string {
		let result = this.#letter;
		for (const [x, y] of this.#points) {
			const [x2, y2] = bend(x, y);
			result += `${x2.toFixed(2)} ${y2.toFixed(2)} `;
		}
		return result;
	}
}

export class Outline {
	static #sizes: ReadonlyMap<string, number> = new Map([["M", 2], ["L", 2], ["H", 1], ["V", 1], ["C", 6], ["S", 4], ["Q", 4], ["T", 2], ["Z", 0]]);
	#segments: Segment[] = [];
	#x: number = 0;
	#y: number = 0;
	#startX: number = 0;
	#startY: number = 0;
	#controlX: number = 0;
	#controlY: number = 0;

	constructor(text: string) {
		let previous = String.empty;
		for (const [, letter, tail] of text.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
			const numbers = Array.from(tail.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g), ([number]) => Number(number));
			const kind = letter.toUpperCase();
			const size = Outline.#sizes.get(kind);
			if (size === undefined) throw new SyntaxError(`Outline command '${letter}' is not supported`);
			const relative = letter !== kind;
			if (size === 0) {
				this.#close();
				previous = kind;
				continue;
			}
			for (let index = 0; index < numbers.length; index += size) {
				const step = kind === "M" && index > 0 ? "L" : kind;
				this.#add(step, this.#absolute(step, numbers.slice(index, index + size), relative), previous);
				previous = step;
			}
		}
	}

	#absolute(kind: string, numbers: number[], relative: boolean): number[] {
		if (!relative) return numbers;
		const x = this.#x;
		const y = this.#y;
		if (kind === "V") return numbers.map(value => value + y);
		return numbers.map((value, index) => value + (index % 2 === 0 ? x : y));
	}

	#close(): void {
		this.#segments.push(new Segment("Z", []));
		this.#x = this.#startX;
		this.#y = this.#startY;
	}

	#add(kind: string, numbers: number[], previous: string): void {
		const x = this.#x;
		const y = this.#y;
		switch (kind) {
		case "M":
			this.#startX = numbers[0];
			this.#startY = numbers[1];
			return this.#push("M", numbers);
		case "L": return this.#push("L", numbers);
		case "H": return this.#push("L", [numbers[0], y]);
		case "V": return this.#push("L", [x, numbers[0]]);
		case "C":
		case "Q": return this.#push(kind, numbers);
		case "S": return this.#push("C", [...this.#mirror("CS", previous), ...numbers]);
		default: return this.#push("Q", [...this.#mirror("QT", previous), ...numbers]);
		}
	}

	#mirror(kinds: string, previous: string): number[] {
		const x = this.#x;
		const y = this.#y;
		if (previous === String.empty || !kinds.includes(previous)) return [x, y];
		return [2 * x - this.#controlX, 2 * y - this.#controlY];
	}

	#push(letter: string, numbers: readonly number[]): void {
		const points: (readonly [number, number])[] = [];
		for (let index = 0; index < numbers.length; index += 2) points.push([numbers[index], numbers[index + 1]]);
		this.#segments.push(new Segment(letter, points));
		const { length } = numbers;
		this.#x = numbers[length - 2];
		this.#y = numbers[length - 1];
		if (length < 4) return;
		this.#controlX = numbers[length - 4];
		this.#controlY = numbers[length - 3];
	}

	bend(bend: Bend): string {
		return this.#segments.map(segment => segment.bend(bend)).join(String.empty);
	}
}
//#endregion
