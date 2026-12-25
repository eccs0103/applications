"use strict";

import "adaptive-extender/web";
import { Spring } from "../models/spring.js";

const { max, min, hypot, sin, ceil } = Math;

//#region Light
export enum Glow {
	moon = "moon",
	lamp = "lamp",
	window = "window",
	door = "door",
	tree = "tree",
	box = "box",
	chapel = "chapel",
	spot = "spot",
	flash = "flash",
}

class Caster {
	#x: number;
	#y: number;
	#width: number;
	#height: number;

	constructor({ x, y, width, height }: DOMRect) {
		this.#x = x;
		this.#y = y;
		this.#width = width;
		this.#height = height;
	}

	cast(context: CanvasRenderingContext2D, x: number, y: number): void {
		const height = this.#height;
		const x1 = this.#x;
		const y1 = this.#y;
		const x2 = x1 + x * height;
		const y2 = y1 + y * height;
		const length = max(1, hypot(x2 - x1, y2 - y1));
		const width = this.#width;
		const sideX = -(y2 - y1) / length * width;
		const sideY = (x2 - x1) / length * width * 0.4;
		const shadow = context.createLinearGradient(x1, y1, x2, y2);
		shadow.addColorStop(0, "rgb(0 0 0 / 0.85)");
		shadow.addColorStop(1, "rgb(0 0 0 / 0)");
		context.fillStyle = shadow;
		context.beginPath();
		context.moveTo(x1 - sideX, y1 - sideY);
		context.lineTo(x2 - sideX * 1.3, y2 - sideY * 1.3);
		context.lineTo(x2 + sideX * 1.3, y2 + sideY * 1.3);
		context.lineTo(x1 + sideX, y1 + sideY);
		context.closePath();
		context.fill();
		context.beginPath();
		context.ellipse(x1, y1, width * 1.05, width * 0.3, 0, 0, 7);
		context.fillStyle = "rgb(0 0 0 / 0.5)";
		context.fill();
	}

	lean(x: number, y: number): readonly [number, number] {
		const x2 = this.#x - x;
		const y2 = (this.#y - y) * 1.4;
		const length = max(1, hypot(x2, y2));
		const reach = 0.45 + min(0.5, length / 400);
		return [x2 / length * reach, y2 / length * reach * 0.6];
	}
}

class Pool {
	#colour: string;
	#area: DOMRect;
	#strength: number;

	constructor(colour: string, area: DOMRect, strength: number) {
		this.#colour = colour;
		this.#area = area;
		this.#strength = strength;
	}

	draw(context: CanvasRenderingContext2D, level: number): void {
		const strength = min(1, level * this.#strength);
		if (strength < 0.01) return;
		const { x, y, width, height } = this.#area;
		const colour = this.#colour;
		const pool = context.createRadialGradient(0, 0, 0, 0, 0, 1);
		for (let index = 0; index <= 5; index++) {
			const part = index / 5;
			pool.addColorStop(part, `rgb(${colour} / ${strength * (1 - part) ** 1.8})`);
		}
		context.save();
		context.translate(x, y);
		context.scale(width, height);
		context.fillStyle = pool;
		context.fillRect(-1, -1, 2, 2);
		context.restore();
	}
}

export class Light {
	static #ratio: number = 5;
	#contextShade: CanvasRenderingContext2D;
	#contextBloom: CanvasRenderingContext2D;
	#contextBeam: CanvasRenderingContext2D;
	#levels: ReadonlyMap<Glow, Spring> = new Map(Object.values(Glow).map(glow => [glow, new Spring(60, 13)]));
	#casters: readonly Caster[] = [new Caster(new DOMRect(256, 507, 46, 150)), new Caster(new DOMRect(314, 550, 24, 92)), new Caster(new DOMRect(214, 622, 24, 50)), new Caster(new DOMRect(298, 633, 25, 32)), new Caster(new DOMRect(134, 612, 24, 118)), new Caster(new DOMRect(186, 508, 3, 140)), new Caster(new DOMRect(32, 622, 26, 24))];
	#lantern: readonly Pool[] = [new Pool("255 196 96", new DOMRect(0, 400, 230, 230), 0.62), new Pool("255 206 120", new DOMRect(0, 530, 190, 72), 0.42)];
	#halo: readonly Pool[] = [new Pool("255 214 120", new DOMRect(0, 387, 105, 105), 0.55), new Pool("255 244 210", new DOMRect(0, 387, 26, 26), 0.8)];
	#pools: ReadonlyMap<Glow, readonly Pool[]> = new Map([
		[Glow.window, [new Pool("255 190 90", new DOMRect(38, 500, 95, 46), 0.5), new Pool("255 190 90", new DOMRect(38, 420, 60, 60), 0.45)]],
		[Glow.door, [new Pool("255 200 110", new DOMRect(82, 500, 80, 60), 0.75)]],
		[Glow.tree, [new Pool("255 170 120", new DOMRect(256, 430, 110, 110), 0.5), new Pool("255 120 120", new DOMRect(210, 512, 60, 24), 0.4), new Pool("120 200 255", new DOMRect(256, 520, 60, 24), 0.4), new Pool("160 255 130", new DOMRect(300, 512, 60, 24), 0.35)]],
		[Glow.box, [new Pool("255 215 120", new DOMRect(298, 590, 90, 80), 0.8)]],
		[Glow.chapel, [new Pool("255 215 130", new DOMRect(137, 380, 60, 50), 0.7)]],
	]);
	#blooms: ReadonlyMap<Glow, readonly Pool[]> = new Map([
		[Glow.moon, [new Pool("255 238 190", new DOMRect(284, 122, 120, 120), 0.5)]],
		[Glow.window, [new Pool("255 205 110", new DOMRect(38, 420, 46, 46), 0.45)]],
		[Glow.door, [new Pool("255 205 110", new DOMRect(80, 446, 46, 60), 0.45)]],
		[Glow.tree, [new Pool("255 200 140", new DOMRect(256, 425, 95, 110), 0.3), new Pool("255 236 150", new DOMRect(256, 330, 44, 44), 0.7)]],
		[Glow.box, [new Pool("255 226 130", new DOMRect(298, 590, 60, 70), 0.55)]],
		[Glow.chapel, [new Pool("255 222 140", new DOMRect(137, 372, 44, 44), 0.6)]],
		[Glow.spot, [new Pool("255 240 200", new DOMRect(134, 520, 110, 120), 0.3)]],
	]);
	#lampX: number = 160;
	#fresh: boolean = false;

	constructor(canvasShade: HTMLCanvasElement, canvasBloom: HTMLCanvasElement) {
		this.#contextShade = this.#context(canvasShade);
		this.#contextBloom = this.#context(canvasBloom);
		this.#contextBeam = this.#context(document.createElement("canvas"));
		for (const glow of [Glow.moon, Glow.lamp]) {
			const spring = this.#spring(glow);
			spring.value = 1;
			spring.target = 1;
		}
	}

	#context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
		const context = canvas.getContext("2d");
		if (context === null) throw new ReferenceError("Canvas context is not available");
		return context;
	}

	#spring(glow: Glow): Spring {
		const spring = this.#levels.get(glow);
		if (spring === undefined) throw new ReferenceError(`Unknown glow '${glow}'`);
		return spring;
	}

	#level(glow: Glow): number {
		return max(0, this.#spring(glow).value);
	}

	turn(glow: Glow, level: number): void {
		this.#spring(glow).target = level;
	}

	jolt(glow: Glow, level: number): void {
		this.#spring(glow).value = level;
		this.#fresh = false;
	}

	swing(angle: number): void {
		this.#lampX = 160 - angle * 0.5;
		this.#fresh = false;
	}

	refresh(): void {
		this.#fresh = false;
	}

	update(seconds: number, svgYard: SVGSVGElement): void {
		let fresh = this.#fresh;
		for (const spring of this.#levels.values()) {
			if (spring.still) continue;
			spring.update(seconds);
			fresh = false;
		}
		if (fresh) return;
		this.#fresh = true;
		const matrix = svgYard.getScreenCTM();
		if (matrix === null) return;
		const ratio = Light.#ratio;
		const { innerWidth, innerHeight } = window;
		const width = ceil(innerWidth / ratio);
		const height = ceil(innerHeight / ratio);
		const contexts = [this.#contextShade, this.#contextBloom, this.#contextBeam];
		for (const context of contexts) {
			const { canvas } = context;
			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}
			context.setTransform(matrix.a / ratio, 0, 0, matrix.d / ratio, matrix.e / ratio, matrix.f / ratio);
		}
		this.#shade();
		this.#bloom();
	}

	#shade(): void {
		const context = this.#contextShade;
		const lamp = this.#level(Glow.lamp);
		const flash = this.#level(Glow.flash);
		const spot = this.#level(Glow.spot);
		const dim = 1 - spot * 0.45;
		context.globalCompositeOperation = "source-over";
		const night = context.createLinearGradient(0, 0, 0, 480);
		const add = lamp * 16 + flash * 120;
		const sky = `rgb(${(196 + add) * dim} ${(200 + add) * dim} ${(224 + add) * dim})`;
		const yard = `rgb(${(106 + add) * dim} ${(116 + add) * dim} ${(180 + add) * dim})`;
		night.addColorStop(0, sky);
		night.addColorStop(0.5, sky);
		night.addColorStop(0.72, yard);
		context.fillStyle = night;
		context.fillRect(-4000, -4000, 9000, 9000);
		context.globalCompositeOperation = "lighter";
		this.#moonlight(context);
		this.#lamplight(context, lamp * (1 - spot * 0.75));
		this.#draw(context, this.#pools);
		this.#spotlight(context, spot);
	}

	#moonlight(context: CanvasRenderingContext2D): void {
		const moon = this.#level(Glow.moon) * (1 - this.#level(Glow.spot) * 0.5);
		if (moon < 0.01) return;
		this.#beam(context, moon, (contextBeam) => {
			contextBeam.fillStyle = "rgb(86 84 62)";
			contextBeam.fillRect(-4000, -4000, 9000, 9000);
			contextBeam.globalCompositeOperation = "destination-out";
			for (const caster of this.#casters) caster.cast(contextBeam, -0.4, 0.2);
		});
	}

	#lamplight(context: CanvasRenderingContext2D, level: number): void {
		if (level < 0.01) return;
		const x = this.#lampX;
		this.#beam(context, level, (contextBeam) => {
			contextBeam.save();
			contextBeam.translate(x, 0);
			for (const pool of this.#lantern) pool.draw(contextBeam, 1);
			contextBeam.restore();
			contextBeam.globalCompositeOperation = "destination-out";
			for (const caster of this.#casters) {
				const [leanX, leanY] = caster.lean(x, 508);
				caster.cast(contextBeam, leanX, leanY);
			}
		});
	}

	#spotlight(context: CanvasRenderingContext2D, level: number): void {
		if (level < 0.01) return;
		const x = this.#lampX;
		const cone = context.createLinearGradient(x, 385, 134, 600);
		cone.addColorStop(0, `rgb(255 236 190 / ${level / 6})`);
		cone.addColorStop(1, `rgb(255 230 180 / ${level * 0.11})`);
		context.fillStyle = cone;
		for (let index = 0; index < 6; index++) {
			const width = 46 + index * 6;
			context.beginPath();
			context.moveTo(x - 4 - index, 380);
			context.lineTo(x + 4 + index, 390);
			context.lineTo(134 + width, 612);
			context.ellipse(134, 612, width, 10 + index * 2, 0, 0, 3.15);
			context.closePath();
			context.fill();
		}
	}

	#beam(context: CanvasRenderingContext2D, level: number, paint: (context: CanvasRenderingContext2D) => void): void {
		const contextBeam = this.#contextBeam;
		contextBeam.globalCompositeOperation = "source-over";
		contextBeam.clearRect(-4000, -4000, 9000, 9000);
		paint(contextBeam);
		context.save();
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.globalAlpha = min(1, level);
		context.drawImage(contextBeam.canvas, 0, 0);
		context.restore();
	}

	#draw(context: CanvasRenderingContext2D, pools: ReadonlyMap<Glow, readonly Pool[]>): void {
		for (const [glow, list] of pools) {
			const level = this.#level(glow);
			for (const pool of list) pool.draw(context, level);
		}
	}

	#bloom(): void {
		const context = this.#contextBloom;
		context.globalCompositeOperation = "source-over";
		context.clearRect(-4000, -4000, 9000, 9000);
		context.globalCompositeOperation = "lighter";
		this.#draw(context, this.#blooms);
		const lamp = this.#level(Glow.lamp);
		context.translate(this.#lampX, 0);
		for (const pool of this.#halo) pool.draw(context, lamp);
	}
}
//#endregion
