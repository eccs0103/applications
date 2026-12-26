"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";

const { cos, exp, max, min, PI, sin } = Math;
const random = Random.global;

//#region Merge sparks
class Spark {
	#element: SVGElement;
	#x: number;
	#y: number;
	#speedX: number;
	#speedY: number;
	#size: number;
	#spin: number = random.number(-500, 500);
	#life: number = random.number(0.55, 0.95);
	#age: number = 0;

	constructor(element: SVGElement, point: DOMPoint, radius: number) {
		const angle = random.number(0, 2 * PI);
		const speed = random.number(90, 190) + radius * 3.4;
		this.#element = element;
		this.#x = point.x + cos(angle) * radius * 0.5;
		this.#y = point.y + sin(angle) * radius * 0.5;
		this.#speedX = cos(angle) * speed;
		this.#speedY = sin(angle) * speed - 70;
		this.#size = random.number(0.7, 1.2) * (0.7 + radius / 60);
	}

	update(seconds: number): boolean {
		const element = this.#element;
		const age = this.#age + seconds;
		this.#age = age;
		const life = this.#life;
		const drag = exp(-3.2 * seconds);
		const speedY = this.#speedY * drag + 420 * seconds;
		this.#speedX *= drag;
		this.#speedY = speedY;
		this.#x += this.#speedX * seconds;
		this.#y += speedY * seconds;
		const size = this.#size * min(1, age * 14) * (1 - (age / life) ** 3);
		element.setAttribute("transform", `translate(${this.#x.toFixed(1)} ${this.#y.toFixed(1)}) rotate(${(age * this.#spin).toFixed(0)}) scale(${max(0, size).toFixed(3)})`);
		if (age < life) return true;
		element.remove();
		return false;
	}
}

class Ring {
	#circleRing: SVGCircleElement;
	#place: string;
	#radius: number;
	#age: number = 0;

	constructor(circleRing: SVGCircleElement, point: DOMPoint, radius: number) {
		this.#circleRing = circleRing;
		this.#place = `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`;
		this.#radius = radius;
	}

	update(seconds: number): boolean {
		const age = this.#age + seconds;
		this.#age = age;
		const part = min(1, age / 0.42);
		const size = this.#radius / 20 * (0.7 + 1 * (1 - (1 - part) ** 3));
		const circleRing = this.#circleRing;
		circleRing.setAttribute("transform", `${this.#place} scale(${size.toFixed(3)})`);
		circleRing.setAttribute("opacity", (0.8 * (1 - part)).toFixed(2));
		if (part < 1) return true;
		circleRing.remove();
		return false;
	}
}

export class MergeSparks {
	static #shapes: readonly string[] = Object.freeze(["M0 -8Q1.6 -1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6 -8 0Q-1.6 -1.6 0 -8Z", "M-4 0A4 4 0 1 1 4 0A4 4 0 1 1 -4 0Z", "M-5 -2.5Q-5 -4 -3.5 -4H3.5Q5 -4 5 -2.5V2.5Q5 4 3.5 4H-3.5Q-5 4 -5 2.5Z"]);
	static #limit: number = 90;
	#gSparks: SVGGElement;
	#sparks: Spark[] = [];
	#rings: Ring[] = [];

	constructor(gSparks: SVGGElement) {
		this.#gSparks = gSparks;
	}

	burst(point: DOMPoint, radius: number, colors: readonly string[]): void {
		const circleRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
		circleRing.setAttribute("r", "20");
		circleRing.setAttribute("fill", "none");
		circleRing.setAttribute("stroke", colors[0]);
		circleRing.setAttribute("stroke-width", "3");
		this.#gSparks.appendChild(circleRing);
		this.#rings.push(new Ring(circleRing, point, radius));
		this.scatter(point, radius, colors);
	}

	scatter(point: DOMPoint, radius: number, colors: readonly string[]): void {
		const sparks = this.#sparks;
		const count = min(8 + radius / 5, MergeSparks.#limit - sparks.length);
		for (let index = 0; index < count; index++) {
			const pathSpark = document.createElementNS("http://www.w3.org/2000/svg", "path");
			pathSpark.setAttribute("d", random.item(MergeSparks.#shapes));
			pathSpark.setAttribute("fill", colors[index % colors.length]);
			this.#gSparks.appendChild(pathSpark);
			sparks.push(new Spark(pathSpark, point, radius));
		}
	}

	update(seconds: number): void {
		this.#sparks = this.#sparks.filter(spark => spark.update(seconds));
		this.#rings = this.#rings.filter(ring => ring.update(seconds));
	}
}
//#endregion
