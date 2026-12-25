"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Spring } from "../models/spring.js";

const { sin, max } = Math;
const random = Random.global;

//#region Weather
class Flake {
	#depth: number = random.number(0.35, 1);
	#x: number = random.number(1);
	#y: number = random.number(1);
	#phase: number = random.number(6);

	fall(context: CanvasRenderingContext2D, seconds: number, wind: number): void {
		const depth = this.#depth;
		const { width, height } = context.canvas;
		this.#phase += seconds * (0.6 + depth);
		this.#y += seconds * depth * 70 / height;
		this.#x += seconds * (wind * depth + sin(this.#phase) * 12) / width;
		if (this.#y > 1.02) {
			this.#y = -0.02;
			this.#x = random.number(1);
		}
		this.#x -= Math.floor(this.#x);
		context.globalAlpha = 0.35 + depth * 0.6;
		context.beginPath();
		context.arc(this.#x * width, this.#y * height, 0.8 + depth * depth * 2.6, 0, 7);
		context.fill();
	}
}

export class Weather {
	#context: CanvasRenderingContext2D;
	#flakes: Flake[] = Array.from({ length: 90 }, () => new Flake());
	#wind: Spring = new Spring(1.2, 1.6);
	#pace: Spring = new Spring(2, 3);

	constructor(canvasSnow: HTMLCanvasElement) {
		const context = canvasSnow.getContext("2d");
		if (context === null) throw new ReferenceError("Canvas context is not available");
		this.#context = context;
		this.#wind.target = 8;
		this.#pace.value = 1;
		this.#pace.target = 1;
	}

	gust(speed: number): void {
		this.#wind.push(speed);
	}

	async calm(duration: number): Promise<void> {
		const pace = this.#pace;
		pace.target = 0.12;
		await Promise.asTimeout(duration);
		pace.target = 1;
	}

	update(seconds: number): void {
		const wind = this.#wind;
		const pace = this.#pace;
		wind.update(seconds);
		pace.update(seconds);
		const context = this.#context;
		const { canvas } = context;
		const { innerWidth, innerHeight } = window;
		if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
			canvas.width = innerWidth;
			canvas.height = innerHeight;
		}
		context.globalAlpha = 1;
		context.clearRect(0, 0, innerWidth, innerHeight);
		context.fillStyle = "white";
		for (const flake of this.#flakes) flake.fall(context, seconds * max(0, pace.value), wind.value);
	}
}
//#endregion
