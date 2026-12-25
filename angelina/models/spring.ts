"use strict";

import "adaptive-extender/core";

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
		return Math.abs(this.#speed) < 0.01 && Math.abs(this.value - this.target) < 0.001;
	}

	push(speed: number): void {
		this.#speed += speed;
	}

	update(seconds: number): void {
		const steps = Math.max(1, Math.ceil(seconds * 240));
		const step = seconds / steps;
		for (let index = 0; index < steps; index++) {
			const force = (this.target - this.value) * this.#stiffness - this.#speed * this.#damping;
			this.#speed += force * step;
			this.value += this.#speed * step;
		}
	}
}
//#endregion
