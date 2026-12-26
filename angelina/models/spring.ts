"use strict";

import "adaptive-extender/core";

const { abs, ceil, max } = Math;

//#region Spring
export class Spring {
	#stiffness: number;
	#damping: number;
	#speed: number = 0;
	value: number = 0;
	target: number = 0;

	constructor(stiffness: number, damping: number) {
		this.#stiffness = stiffness;
		this.#damping = damping;
	}

	get still(): boolean {
		return abs(this.#speed) < 0.01 && abs(this.value - this.target) < 0.001;
	}

	push(speed: number): void {
		this.#speed += speed;
	}

	update(seconds: number): void {
		const steps = max(1, ceil(seconds * 240));
		const step = seconds / steps;
		for (let index = 0; index < steps; index++) {
			const force = (this.target - this.value) * this.#stiffness - this.#speed * this.#damping;
			this.#speed += force * step;
			this.value += this.#speed * step;
		}
	}
}
//#endregion
