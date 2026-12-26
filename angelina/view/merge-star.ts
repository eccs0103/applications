"use strict";

import "adaptive-extender/web";
import { MergeBox } from "../models/merge-box.js";
import { type MergeSparks } from "./merge-sparks.js";
import { type Toy, ToyMood } from "./merge-toy.js";

const { max, min, PI, sin } = Math;

//#region Merge star
export class MergeStar {
	static #bloom: number = 0.5;
	static #crouch: number = 1.9;
	static #launch: number = 2.3;
	static #end: number = 3.1;
	#toy: Toy;
	#gShine: SVGGElement;
	#sparks: MergeSparks;
	#x: number;
	#y: number;
	#clock: number = 0;
	#trail: number = 0;

	constructor(toy: Toy, gShine: SVGGElement, sparks: MergeSparks) {
		this.#toy = toy;
		this.#gShine = gShine;
		this.#sparks = sparks;
		this.#x = toy.x;
		this.#y = toy.y;
		toy.cheer(MergeStar.#end);
	}

	get toy(): Toy {
		return this.#toy;
	}

	update(seconds: number, sight: DOMPoint): boolean {
		const x2 = this.#x;
		const y2 = this.#y;
		const clock = this.#clock + seconds;
		this.#clock = clock;
		const toy = this.#toy;
		if (clock >= MergeStar.#end) {
			this.#gShine.setAttribute("display", "none");
			toy.remove();
			return false;
		}
		const middle = MergeBox.width / 2;
		const height = MergeBox.height * 0.42;
		const part = ((clock - MergeStar.#bloom) / 1.3).clamp(0, 1);
		const ease = part * part * (3 - 2 * part);
		const x = x2 + (middle - x2) * ease;
		let y = y2 + (height - y2) * ease + sin(clock * 5) * 4 * ease;
		const crouch = ((clock - MergeStar.#crouch) / 0.4).clamp(0, 1);
		if (crouch > 0) {
			y += sin(crouch * PI / 2) * 30;
			toy.press(PI / 2, 0.24 * sin(crouch * PI / 2));
		}
		const flight = max(0, clock - MergeStar.#launch);
		if (flight > 0) {
			y -= 2600 * flight * flight;
			toy.press(PI / 2, -0.2);
			this.#spill(seconds, x, y);
		}
		toy.place(x, y, sin(clock * 4.4) * 0.16 * (1 - crouch));
		toy.mood = ToyMood.glad;
		toy.update(seconds, sight);
		this.#glow(x, y, flight);
		return true;
	}

	#spill(seconds: number, x: number, y: number): void {
		const trail = this.#trail + seconds;
		this.#trail = trail;
		if (trail < 0.05) return;
		this.#trail = 0;
		this.#sparks.scatter(new DOMPoint(x, y + 60), 16, this.#toy.colors);
	}

	#glow(x: number, y: number, flight: number): void {
		const clock = this.#clock;
		const gShine = this.#gShine;
		const light = min(1, clock * 1.6) * max(0, 1 - flight * 2.4);
		gShine.removeAttribute("display");
		gShine.setAttribute("opacity", light.toFixed(2));
		gShine.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(clock * 32).toFixed(1)}) scale(${(0.6 + 0.4 * light + 0.05 * sin(clock * 7)).toFixed(3)})`);
	}
}
//#endregion
