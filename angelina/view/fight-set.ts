"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { type Ball, type Fir, type Point, type Spot, type Wall } from "../models/cat-fight.js";
import { Spring } from "../models/spring.js";
import { Warp } from "./warp.js";

const { sin, cos, abs, PI, max, min, hypot, atan2 } = Math;
const random = Random.global;

//#region Shape
export class Shape {
	static #space: string = "http://www.w3.org/2000/svg";

	static group(parent: SVGElement): SVGElement {
		return Shape.#add(parent, "g");
	}

	static circle(parent: SVGElement, radius: number): SVGElement {
		const circle = Shape.#add(parent, "circle");
		circle.setAttribute("r", String(radius));
		return circle;
	}

	static path(parent: SVGElement, outline: string): SVGElement {
		const path = Shape.#add(parent, "path");
		path.setAttribute("d", outline);
		return path;
	}

	static #add(parent: SVGElement, name: string): SVGElement {
		const element = document.createElementNS(Shape.#space, name);
		if (!(element instanceof SVGElement)) throw new TypeError(`Unable to draw '${name}'`);
		parent.appendChild(element);
		return element;
	}
}
//#endregion

//#region Fort
export class Fort {
	static #lumps: readonly number[] = Object.freeze([3, 0, -3, 1, -2, -4, 0, -2, 2]);
	#gFort: SVGGElement;
	#pathWall: SVGPathElement;
	#pathShade: SVGPathElement;
	#depth: number;
	#springs: readonly Spring[] = Array.from(Fort.#lumps, () => new Spring(240, 13));

	constructor(gFort: SVGGElement, depth: number) {
		this.#gFort = gFort;
		this.#pathWall = gFort.getElement(SVGPathElement, "path[data-bone=\"wall\"]");
		this.#pathShade = gFort.getElement(SVGPathElement, "path[data-bone=\"shade\"]");
		this.#depth = depth;
	}

	place({ x, y, scale }: Spot): void {
		this.#gFort.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
	}

	melt(): void {
		for (const spring of this.#springs) spring.value = 0;
	}

	update(wall: Wall, tall: number, seconds: number): void {
		const { columns } = wall;
		for (const [index, spring] of this.#springs.entries()) {
			spring.target = columns[index];
			spring.update(seconds);
		}
		this.#pathWall.setAttribute("d", this.#outline(wall.half, tall));
		this.#pathShade.setAttribute("d", this.#outline(wall.half - 7, tall * 0.42));
	}

	#outline(half: number, tall: number): string {
		const depth = this.#depth;
		const springs = this.#springs;
		const last = springs.length - 1;
		const points = springs.map((spring, index): Point => ({ x: half * (index / last * 2 - 1), y: -max(2, spring.value * tall + Fort.#lumps[index]) }));
		const [first] = points;
		const step = 2 * half / last;
		let result = `M${-half - 9} ${depth}Q${-half - 7} ${first.y * 0.5} ${first.x} ${first.y}`;
		for (let index = 1; index <= last; index++) {
			const before = points[index - 1];
			const { x, y } = points[index];
			result += `C${before.x + step * 0.5} ${before.y} ${x - step * 0.5} ${y} ${x} ${y}`;
		}
		return `${result}Q${half + 7} ${points[last].y * 0.5} ${half + 9} ${depth}Z`;
	}
}
//#endregion

//#region Conifer
export class Conifer {
	#gFir: SVGGElement;
	#gCap: SVGGElement;
	#warp: Warp;
	#sway: Spring = new Spring(90, 5);
	#snow: Spring = new Spring(60, 11);

	constructor(gFir: SVGGElement) {
		this.#gFir = gFir;
		this.#gCap = gFir.getElement(SVGGElement, "g[data-bone=\"cap\"]");
		this.#warp = new Warp(gFir.getElements(SVGPathElement, "path[data-warp]"));
	}

	place({ x, y, scale }: Spot): void {
		this.#gFir.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
	}

	hit(): void {
		this.#sway.push(150);
	}

	update(fir: Fir, clock: number, seconds: number): void {
		const sway = this.#sway;
		const snow = this.#snow;
		sway.update(seconds);
		snow.target = fir.laden ? 1 : 0;
		snow.update(fir.laden ? seconds * 0.4 : seconds * 2);
		const bend = sway.value + sin(clock * 0.9) * 0.8;
		this.#warp.bend((x, y) => {
			const height = -y / 116;
			return [x + bend * height * height, y + abs(bend) * 0.12 * height];
		});
		const size = max(0.01, snow.value);
		const gCap = this.#gCap;
		gCap.setAttribute("transform", `translate(0 ${(1 - size) * 14}) scale(${0.7 + size * 0.3} ${size})`);
		gCap.setAttribute("opacity", String(min(1, size * 2)));
	}
}
//#endregion

//#region Moon face
export class MoonFace {
	#gMoon: SVGGElement;
	#gBall: SVGGElement;
	#gLook: SVGGElement;
	#pathCrown: SVGPathElement;
	#pathCloud: SVGPathElement;
	#fall: Spring = new Spring(150, 11);
	#crown: Spring = new Spring(220, 12);
	#hat: number = 0;
	#rest: number = 0;

	constructor(gMoon: SVGGElement) {
		this.#gMoon = gMoon;
		this.#gBall = gMoon.getElement(SVGGElement, "g[data-bone=\"ball\"]");
		this.#gLook = gMoon.getElement(SVGGElement, "g[data-bone=\"look\"]");
		this.#pathCrown = gMoon.getElement(SVGPathElement, "path[data-bone=\"crown\"]");
		this.#pathCloud = gMoon.getElement(SVGPathElement, "path[data-bone=\"cloud\"]");
	}

	place({ x, y, scale }: Spot): void {
		this.#gMoon.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
	}

	crown(): void {
		this.#hat = 9;
		this.#crown.push(6);
		this.#fall.push(150);
	}

	update(dazzled: boolean, calm: boolean, seconds: number): void {
		const fall = this.#fall;
		const crown = this.#crown;
		const hat = this.#hat - seconds;
		const rest = dazzled ? 1.2 : this.#rest - seconds;
		this.#hat = hat;
		this.#rest = rest;
		fall.target = dazzled ? 34 : 0;
		fall.update(seconds);
		crown.target = hat > 0 ? 1 : 0;
		crown.update(seconds);
		const stretch = (fall.target - fall.value) * 0.005;
		const size = 1 - max(0, fall.value) * 0.007;
		this.#gBall.setAttribute("transform", `translate(0 ${fall.value}) scale(${size * (1 - stretch * 0.6)} ${size * (1 + stretch)})`);
		this.#pathCloud.setAttribute("transform", `translate(${fall.value * -0.12} ${fall.value * 0.1})`);
		const snow = max(0, crown.value);
		this.#pathCrown.setAttribute("transform", `scale(${min(1.2, snow)} ${snow})`);
		const { dataset } = this.#gLook;
		dataset.eyes = calm ? "shut" : "open";
		if (rest > 0 || hat > 7) dataset.eyes = "wide";
	}
}
//#endregion

//#region Volley
interface Heading {
	angle: number;
	stretch: number;
}

export class Volley {
	#gFlights: SVGGElement;
	#elements: Map<Ball, SVGElement> = new Map();

	constructor(gFlights: SVGGElement) {
		this.#gFlights = gFlights;
	}

	clear(): void {
		this.#elements.clear();
		this.#gFlights.replaceChildren();
	}

	update(balls: readonly Ball[]): void {
		const elements = this.#elements;
		for (const [ball, element] of elements) {
			if (balls.includes(ball)) continue;
			element.remove();
			elements.delete(ball);
		}
		for (const ball of balls) {
			const element = elements.get(ball) ?? this.#create(ball);
			const { x, y } = ball.spot;
			const { angle, stretch } = this.#motion(ball);
			element.setAttribute("transform", `translate(${x} ${y}) rotate(${angle}) scale(${ball.radius / 10 * (1 + stretch)} ${ball.radius / 10 * (1 - stretch * 0.7)})`);
		}
	}

	#create(ball: Ball): SVGElement {
		const gBall = Shape.group(this.#gFlights);
		Shape.circle(gBall, 10);
		Shape.path(gBall, "M-7 5Q0 11 7 4Q5 9 0 9Q-5 9 -7 5Z").setAttribute("fill", "#d3dff4");
		this.#elements.set(ball, gBall);
		return gBall;
	}

	#motion({ from, to, part }: Ball): Heading {
		const x = to.x - from.x;
		const length = hypot(x, to.y - from.y);
		const y = to.y - from.y - (26 + length * 0.22) * 4 * (1 - 2 * part);
		return { angle: atan2(y, x) * 180 / PI, stretch: min(0.22, length * 0.0005) };
	}
}
//#endregion

//#region Crumbs
interface CrumbOptions {
	from: Point;
	speedX: number;
	speedY: number;
	radius: number;
	life: number;
	weight: number;
	color: string;
}

class Crumb {
	#element: SVGElement;
	#x: number;
	#y: number;
	#speedX: number;
	#speedY: number;
	#life: number;
	#weight: number;
	#age: number = 0;

	constructor(element: SVGElement, options: CrumbOptions) {
		const { from, speedX, speedY, life, weight, color } = options;
		this.#element = element;
		this.#x = from.x;
		this.#y = from.y;
		this.#speedX = speedX;
		this.#speedY = speedY;
		this.#life = life;
		this.#weight = weight;
		element.setAttribute("fill", color);
	}

	update(seconds: number): boolean {
		const age = this.#age + seconds;
		const life = this.#life;
		const element = this.#element;
		this.#age = age;
		if (age >= life) {
			element.remove();
			return false;
		}
		this.#speedY += this.#weight * seconds;
		this.#x += this.#speedX * seconds;
		this.#y += this.#speedY * seconds;
		const part = age / life;
		const size = part < 0.7 ? 1 : 1 - (part - 0.7) / 0.3;
		element.setAttribute("transform", `translate(${this.#x} ${this.#y}) scale(${size})`);
		return true;
	}
}

export class Crumbs {
	static #limit: number = 90;
	#gCrumbs: SVGGElement;
	#crumbs: Crumb[] = [];

	constructor(gCrumbs: SVGGElement) {
		this.#gCrumbs = gCrumbs;
	}

	clear(): void {
		this.#crumbs = [];
		this.#gCrumbs.replaceChildren();
	}

	#add(options: CrumbOptions): void {
		const crumbs = this.#crumbs;
		if (crumbs.length >= Crumbs.#limit) return;
		crumbs.push(new Crumb(Shape.circle(this.#gCrumbs, options.radius), options));
	}

	splash(from: Point, scale: number, count: number): void {
		for (let index = 0; index < count; index++) {
			const angle = random.number(-PI, 0);
			const speed = random.number(40, 165) * scale;
			this.#add({ from, speedX: cos(angle) * speed, speedY: sin(angle) * speed, radius: random.number(1.6, 4.6) * scale, life: random.number(0.45, 0.8), weight: 420 * scale, color: "#fff" });
		}
	}

	burst(from: Point, scale: number): void {
		for (let index = 0; index < 16; index++) {
			const angle = index / 8 * PI;
			const speed = (index % 2 === 0 ? 130 : 70) * scale;
			this.#add({ from, speedX: cos(angle) * speed, speedY: sin(angle) * speed, radius: (index % 2 === 0 ? 2.4 : 4) * scale, life: 0.6, weight: 160, color: "#fff" });
		}
	}

	chunk(from: Point, scale: number, count: number): void {
		for (let index = 0; index < count; index++) this.#add({ from: { x: from.x + random.number(-16, 16) * scale, y: from.y + random.number(-6, 6) * scale }, speedX: random.number(-46, 46) * scale, speedY: random.number(-90, -20) * scale, radius: random.number(4, 8) * scale, life: random.number(0.6, 0.9), weight: 460 * scale, color: index % 3 === 0 ? "#e2ebfa" : "#fff" });
	}

	glow(from: Point): void {
		this.#add({ from, speedX: random.number(-7, 7), speedY: random.number(-26, -12), radius: random.number(1.2, 2.6), life: random.number(2, 3.6), weight: 0, color: "#ffe9a8" });
	}

	update(seconds: number): void {
		this.#crumbs = this.#crumbs.filter(crumb => crumb.update(seconds));
	}
}
//#endregion

//#region Twinkles
class Twinkle {
	#element: SVGElement;
	#spot: Point;
	#size: Spring = new Spring(140, 8);
	#age: number = 0;

	constructor(element: SVGElement, spot: Point) {
		this.#element = element;
		this.#spot = spot;
		this.#size.target = 1;
	}

	update(seconds: number): boolean {
		const size = this.#size;
		const element = this.#element;
		const age = this.#age + seconds;
		this.#age = age;
		if (age > 14) size.target = 0;
		size.update(seconds);
		if (age > 15) {
			element.remove();
			return false;
		}
		const { x, y } = this.#spot;
		element.setAttribute("transform", `translate(${x} ${y}) rotate(${sin(age * 1.7) * 12}) scale(${max(0, size.value) * (0.72 + sin(age * 4) * 0.1)})`);
		return true;
	}
}

export class Twinkles {
	#gTwinkles: SVGGElement;
	#twinkles: Twinkle[] = [];

	constructor(gTwinkles: SVGGElement) {
		this.#gTwinkles = gTwinkles;
	}

	clear(): void {
		this.#twinkles = [];
		this.#gTwinkles.replaceChildren();
	}

	add(spot: Point): void {
		this.#twinkles.push(new Twinkle(Shape.path(this.#gTwinkles, "M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10Z"), spot));
	}

	update(seconds: number): void {
		this.#twinkles = this.#twinkles.filter(twinkle => twinkle.update(seconds));
	}
}
//#endregion

//#region Dents
class Dent {
	#element: SVGElement;
	#spot: Spot;
	#age: number = 0;

	constructor(element: SVGElement, spot: Spot) {
		this.#element = element;
		this.#spot = spot;
	}

	update(seconds: number): boolean {
		const age = this.#age + seconds;
		const element = this.#element;
		this.#age = age;
		if (age > 9) {
			element.remove();
			return false;
		}
		const { x, y, scale } = this.#spot;
		const size = scale * min(1, 0.4 + age * 8) * min(1, (9 - age) / 5);
		element.setAttribute("transform", `translate(${x} ${y}) scale(${size})`);
		return true;
	}
}

export class Dents {
	#dents: Dent[] = [];

	add(gSlot: SVGGElement, spot: Spot): void {
		const gDent = Shape.group(gSlot);
		gSlot.prepend(gDent);
		Shape.path(gDent, "M-17 0C-16 -7 -6 -8 1 -7C10 -8 17 -5 17 1C15 7 6 7 -1 7C-9 8 -17 6 -17 0Z").setAttribute("fill", "#b9c9ea");
		Shape.path(gDent, "M-16 2C-11 -3 -5 -2 0 -3C7 -4 12 -2 16 2C13 7 6 7 -1 7C-9 8 -15 6 -16 2Z").setAttribute("fill", "#d5e1f6");
		this.#dents.push(new Dent(gDent, spot));
	}

	update(seconds: number): void {
		this.#dents = this.#dents.filter(dent => dent.update(seconds));
	}
}
//#endregion
