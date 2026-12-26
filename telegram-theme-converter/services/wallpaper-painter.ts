"use strict";

import "adaptive-extender/core";
import { type Color } from "adaptive-extender/core";
import { Argb } from "./argb.js";
import { PictureWriter } from "./picture-writer.js";
import { type Codec } from "./codec.js";

const { round, hypot, sin, cos, max, min, abs } = Math;

//#region Blends
interface Point {
	x: number;
	y: number;
}

abstract class Blend {
	#colors: readonly Color[];

	constructor(colors: readonly Color[]) {
		if (new.target === Blend) throw new TypeError("Unable to create an instance of an abstract class");
		this.#colors = colors;
	}

	abstract get side(): number;

	abstract weights(x: number, y: number): number[];

	#paint(rows: Uint8Array, offset: number, weights: readonly number[]): void {
		const total = weights.reduce((sum, weight) => sum + weight, 0);
		let red = 0;
		let green = 0;
		let blue = 0;
		for (const [index, color] of this.#colors.entries()) {
			const share = weights[index] / total;
			red += color.red * share;
			green += color.green * share;
			blue += color.blue * share;
		}
		rows.set([round(red), round(green), round(blue)], offset);
	}

	rows(): Uint8Array {
		const side = this.side;
		const stride = side * 3 + 1;
		const rows = new Uint8Array(stride * side);
		for (let row = 0; row < side; row++) {
			for (let column = 0; column < side; column++) {
				this.#paint(rows, row * stride + 1 + column * 3, this.weights((column + 0.5) / side, (row + 0.5) / side));
			}
		}
		return rows;
	}
}

class SolidBlend extends Blend {
	get side(): number { return 16; }

	weights(x: number, y: number): number[] {
		void x, y;
		return [1];
	}
}

class LinearBlend extends Blend {
	static #angleDefault: number = 45;
	static #directions: ReadonlyMap<number, Point> = new Map([
		[0, { x: 0, y: -1 }],
		[45, { x: 1, y: -1 }],
		[90, { x: 1, y: 0 }],
		[135, { x: 1, y: 1 }],
		[180, { x: 0, y: 1 }],
		[225, { x: -1, y: 1 }],
		[270, { x: -1, y: 0 }],
		[315, { x: -1, y: -1 }],
	]);

	#direction: Point;

	constructor(colors: readonly Color[], angle: number) {
		super(colors);
		const directions = LinearBlend.#directions;
		const direction = directions.get(angle) ?? directions.get(LinearBlend.#angleDefault);
		this.#direction = ReferenceError.suppress(direction, `No direction for the angle ${angle}`);
	}

	get side(): number { return 512; }

	weights(x: number, y: number): number[] {
		const direction = this.#direction;
		const part = 0.5 + ((x - 0.5) * direction.x + (y - 0.5) * direction.y) / (abs(direction.x) + abs(direction.y));
		return [1 - part, part];
	}
}

// The swirl, the four points and the falloff are the constants of Android's own generateGradient (jni/image.cpp).
class MeshBlend extends Blend {
	static #anchors: readonly Point[] = [{ x: 0.8, y: 0.9 }, { x: 0.35, y: 0.75 }, { x: 0.2, y: 0.1 }, { x: 0.65, y: 0.25 }];

	#points: readonly Point[];

	constructor(colors: readonly Color[]) {
		super(colors);
		this.#points = MeshBlend.#anchors.slice(0, colors.length);
	}

	get side(): number { return 512; }

	weights(x: number, y: number): number[] {
		const right = x - 0.5;
		const down = y - 0.5;
		const angle = (0.35 * hypot(right, down)) ** 2 * 6.4;
		const x2 = max(0, min(1, 0.5 + right * cos(angle) - down * sin(angle)));
		const y2 = max(0, min(1, 0.5 + right * sin(angle) + down * cos(angle)));
		return this.#points.map(point => max(0, 0.9 - hypot(x2 - point.x, y2 - point.y)) ** 4);
	}
}
//#endregion

//#region Wallpaper painter
export class WallpaperPainter {
	static #nameBase: string = "chat_wallpaper";
	static #namesGradient: readonly string[] = ["chat_wallpaper_gradient_to", "key_chat_wallpaper_gradient_to2", "key_chat_wallpaper_gradient_to3"];
	static #nameRotation: string = "chat_wallpaper_gradient_rotation";

	static #angle(colors: ReadonlyMap<string, Color>): number {
		const color = colors.get(WallpaperPainter.#nameRotation);
		if (color === undefined) return -1;
		return Argb.fromColor(color);
	}

	static #blend(colors: ReadonlyMap<string, Color>): Blend | null {
		const stops: Color[] = [];
		for (const name of [WallpaperPainter.#nameBase, ...WallpaperPainter.#namesGradient]) {
			const color = colors.get(name);
			if (color === undefined || Argb.fromColor(color) === 0) break;
			stops.push(color);
		}
		switch (stops.length) {
		case 0: return null;
		case 1: return new SolidBlend(stops);
		case 2: return new LinearBlend(stops, WallpaperPainter.#angle(colors));
		default: return new MeshBlend(stops);
		}
	}

	static reads(name: string): boolean {
		return name === WallpaperPainter.#nameBase || name === WallpaperPainter.#nameRotation || WallpaperPainter.#namesGradient.includes(name);
	}

	static async paint(colors: ReadonlyMap<string, Color>, codec: Codec): Promise<Uint8Array | null> {
		const blend = WallpaperPainter.#blend(colors);
		if (blend === null) return null;
		return await PictureWriter.write(blend.rows(), blend.side, codec);
	}
}
//#endregion
