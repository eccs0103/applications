"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";

const { hypot, cos, sin, PI, max, min } = Math;
const random = Random.global;

//#region Snowball
export class Snowball {
	#gFlights: SVGGElement;

	constructor(gFlights: SVGGElement) {
		this.#gFlights = gFlights;
	}

	async fly(from: DOMPoint, to: DOMPoint): Promise<void> {
		const circleBall = this.#circle(8);
		const length = hypot(to.x - from.x, to.y - from.y);
		const height = max(30, length * 0.35);
		const frames: Keyframe[] = Array.from({ length: 17 }, (unused, index) => {
			const part = index / 16;
			const x = from.x + (to.x - from.x) * part;
			const y = from.y + (to.y - from.y) * part - 4 * height * part * (1 - part);
			return { transform: `translate(${x}px, ${y}px) scale(${1.1 - 0.35 * part})` };
		});
		await circleBall.animate(frames, { duration: min(700, 320 + length * 0.9), fill: "both" }).finished;
		circleBall.remove();
		void this.#splash(to);
	}

	#circle(radius: number): SVGCircleElement {
		const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
		circle.setAttribute("r", String(radius));
		this.#gFlights.appendChild(circle);
		return circle;
	}

	async #splash(point: DOMPoint): Promise<void> {
		await Promise.all(Array.from({ length: 9 }, async (unused, index) => {
			const circlePiece = this.#circle(random.number(2, 5));
			const angle = index / 9 * 2 * PI;
			const reach = random.number(14, 30);
			const x = point.x + cos(angle) * reach;
			const y = point.y + sin(angle) * reach;
			const frames: Keyframe[] = [
				{ transform: `translate(${point.x}px, ${point.y}px)`, opacity: 1 },
				{ transform: `translate(${x}px, ${y}px)`, opacity: 1, offset: 0.6 },
				{ transform: `translate(${x}px, ${y + 14}px)`, opacity: 0 },
			];
			await circlePiece.animate(frames, { duration: 520, easing: "ease-out", fill: "both" }).finished;
			circlePiece.remove();
		}));
	}
}
//#endregion
