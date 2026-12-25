"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";

const { cos, sin, PI } = Math;
const random = Random.global;

//#region Particles
export enum Bit {
	snow = "snow",
	star = "star",
	note = "note",
	drop = "drop",
	feather = "feather",
	smoke = "smoke",
	breath = "breath",
	ring = "ring",
	confetti = "confetti",
}

class Shape {
	#outline: string;
	#colours: readonly string[];
	#fall: number;

	constructor(outline: string, colours: readonly string[], fall: number) {
		this.#outline = outline;
		this.#colours = colours;
		this.#fall = fall;
	}

	get fall(): number {
		return this.#fall;
	}

	draw(host: SVGGElement): SVGPathElement {
		const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
		path.setAttribute("d", this.#outline);
		const colours = this.#colours;
		path.setAttribute("fill", colours[Math.trunc(random.number(colours.length))]);
		host.appendChild(path);
		return path;
	}
}

export class Particles {
	static #shapes: ReadonlyMap<Bit, Shape> = new Map([
		[Bit.snow, new Shape("M-4 0Q-4 -4 0 -4Q4 -4 4 0Q4 4 0 4Q-4 4 -4 0Z", ["#ffffff", "#eef4ff"], 60)],
		[Bit.star, new Shape("M0 -6L1.6 -1.6L6 0L1.6 1.6L0 6L-1.600 1.600L-6 0L-1.600 -1.600Z", ["#ffe27a", "#fff6da", "#ffd24a"], 10)],
		[Bit.note, new Shape("M-1 5Q-5 4 -5 7Q-4 10 0 9Q2 8 2 5V-4L8 -6V3Q4 2 4 5Q5 8 8 7Q10 6 10 3V-10L-0 -7V5Z", ["#33416f", "#d3202f", "#2f9e8f"], -50)],
		[Bit.drop, new Shape("M0 -6Q5 1 4 4Q0 8 -4 4Q-5 1 0 -6Z", ["#7fd9ea", "#c9f3fa", "#3aa7c9"], 90)],
		[Bit.feather, new Shape("M-7 4Q-4 -5 7 -5Q5 4 -7 4Z", ["#d2514b", "#f6d9c4", "#a63a3a"], 40)],
		[Bit.smoke, new Shape("M-7 0Q-7 -7 0 -7Q7 -7 7 0Q7 7 0 7Q-7 7 -7 0Z", ["#e6ecf8", "#cfd9ee"], -90)],
		[Bit.breath, new Shape("M-4 0Q-4 -3 -1 -3Q2 -5 4 -2Q7 1 3 3Q-3 4 -4 0Z", ["#ffffff"], -12)],
		[Bit.ring, new Shape("M-9 0Q-9 -4 0 -4Q9 -4 9 0Q9 4 0 4Q-9 4 -9 0ZM-6 0Q-6 2 0 2Q6 2 6 0Q6 -2 0 -2Q-6 -2 -6 0Z", ["#f4f7ff"], -110)],
		[Bit.confetti, new Shape("M-3 -2H3V2H-3Z", ["#ef4b57", "#ffd24a", "#59c2f0", "#8be06f", "#f59ad0"], 90)],
	]);
	#gLayer: SVGGElement;

	constructor(gLayer: SVGGElement) {
		this.#gLayer = gLayer;
	}

	#draw(bit: Bit): readonly [SVGPathElement, Shape] {
		const shape = Particles.#shapes.get(bit);
		if (shape === undefined) throw new ReferenceError(`Unknown bit '${bit}'`);
		return [shape.draw(this.#gLayer), shape];
	}

	async #run(path: SVGPathElement, frames: Keyframe[], duration: number): Promise<void> {
		await path.animate(frames, { duration, fill: "both" }).finished;
		path.remove();
	}

	burst({ x, y }: DOMPoint, bit: Bit, count: number): void {
		for (let index = 0; index < count; index++) {
			const [path, { fall }] = this.#draw(bit);
			const angle = (index + random.number(0.8)) / count * 2 * PI;
			const reach = random.number(16, 44);
			const x2 = x + cos(angle) * reach;
			const y2 = y + sin(angle) * reach * 0.8 - 8;
			const size = random.number(0.5, 1.2);
			const turn = random.number(-300, 300);
			const frames: Keyframe[] = [
				{ transform: `translate(${x}px, ${y}px) scale(0.2)`, opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
				{ transform: `translate(${x2}px, ${y2}px) rotate(${turn * 0.6}deg) scale(${size})`, opacity: 1, offset: 0.45, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
				{ transform: `translate(${x2 + cos(angle) * 8}px, ${y2 + fall * size}px) rotate(${turn}deg) scale(${size * 0.6})`, opacity: 0 },
			];
			void this.#run(path, frames, random.number(600, 1000));
		}
	}

	float({ x, y }: DOMPoint, bit: Bit, reach: DOMPoint): void {
		const [path] = this.#draw(bit);
		const sway = random.number(-10, 10);
		const frames: Keyframe[] = [
			{ transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
			{ transform: `translate(${x + reach.x * 0.25 + sway}px, ${y + reach.y * 0.25}px) scale(0.9)`, opacity: 0.95, offset: 0.25 },
			{ transform: `translate(${x + reach.x * 0.65 - sway}px, ${y + reach.y * 0.65}px) scale(1.3)`, opacity: 0.6, offset: 0.65 },
			{ transform: `translate(${x + reach.x + sway}px, ${y + reach.y}px) scale(1.8)`, opacity: 0 },
		];
		void this.#run(path, frames, random.number(1700, 2500));
	}

	splat({ x, y }: DOMPoint): void {
		const [path] = this.#draw(Bit.snow);
		const frames: Keyframe[] = [
			{ transform: `translate(${x}px, ${y}px) scale(1, 1)`, opacity: 1 },
			{ transform: `translate(${x}px, ${y}px) scale(3.1, 2.7)`, opacity: 1, offset: 0.05, easing: "ease-in" },
			{ transform: `translate(${x}px, ${y + 6}px) scale(2.6, 3.2)`, opacity: 1, offset: 0.7 },
			{ transform: `translate(${x}px, ${y + 26}px) scale(1.4, 2.4)`, opacity: 0 },
		];
		void this.#run(path, frames, 2600);
	}
}
//#endregion
