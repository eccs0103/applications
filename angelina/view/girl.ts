"use strict";

import "adaptive-extender/web";
import { type Progress } from "../models/progress.js";

//#region Girl
export enum Mood {
	calm = "calm",
	glad = "glad",
	wow = "wow",
}

export class Girl {
	#gGirl: SVGGElement;
	#turn: number = 0;
	#throws: number = 0;

	constructor(gGirl: SVGGElement) {
		this.#gGirl = gGirl;
	}

	get center(): DOMPoint {
		return new DOMPoint(96, 500);
	}

	holds(target: Element): boolean {
		return this.#gGirl.contains(target);
	}

	wear(progress: Progress): void {
		const { dataset } = this.#gGirl;
		const { outfit, face } = progress;
		dataset.face = face;
		if (dataset.outfit === outfit) return;
		dataset.outfit = outfit;
		this.#replay("dressed");
	}

	toss(target: DOMPoint): DOMPoint {
		const { x } = this.center;
		const left = target.x < x;
		const gGirl = this.#gGirl;
		const { dataset } = gGirl;
		dataset.side = left ? "left" : "right";
		dataset.pose = "toss";
		void this.#rest(420);
		return new DOMPoint(left ? x - 48 : x + 48, 506);
	}

	async feel(mood: Mood, duration: number): Promise<void> {
		const { dataset } = this.#gGirl;
		dataset.mood = mood;
		const turn = ++this.#turn;
		await Promise.asTimeout(duration);
		if (turn !== this.#turn) return;
		dataset.mood = Mood.calm;
	}

	async cover(): Promise<void> {
		const gGirl = this.#gGirl;
		void this.feel(Mood.wow, 1300);
		gGirl.classList.add("covered");
		await Promise.asTimeout(1300);
		gGirl.classList.remove("covered");
		this.#replay("shaken");
		await this.feel(Mood.glad, 1200);
	}

	twirl(): void {
		this.#replay("twirled");
		void this.feel(Mood.glad, 1200);
	}

	#replay(name: string): void {
		const gGirl = this.#gGirl;
		const { classList } = gGirl;
		classList.remove(name);
		void gGirl.getBBox();
		classList.add(name);
	}

	async #rest(duration: number): Promise<void> {
		const count = ++this.#throws;
		await Promise.asTimeout(duration);
		if (count !== this.#throws) return;
		const { dataset } = this.#gGirl;
		dataset.pose = "stand";
	}
}
//#endregion
