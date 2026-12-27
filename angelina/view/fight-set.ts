"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { type Ball, type Fir, type Point, type Spot, type Wall } from "../models/cat-fight.js";
import { Spring } from "../models/spring.js";
import { Warp } from "./warp.js";

const { sin, cos, abs, PI, max, min } = Math;
const random = Random.global;

//#region Shape
class Shape {
	static #space = "http://www.w3.org/2000/svg" as const;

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
		let still = seconds > 0;
		for (const [index, spring] of this.#springs.entries()) {
			const { value } = spring;
			spring.target = columns[index];
			spring.update(seconds);
			still &&= spring.value === value;
		}
		if (still) return;
		this.#pathWall.setAttribute("d", this.#outline(wall.half, tall));
		this.#pathShade.setAttribute("d", this.#outline(wall.half - 7, tall * 0.42));
	}

	#outline(half: number, tall: number): string {
		const depth = this.#depth;
		const springs = this.#springs;
		const last = springs.length - 1;
		const points = springs.map((spring, index): Point => ({ x: half * (index / last * 2 - 1), y: -max(2, spring.value * tall + Fort.#lumps[index]) }));
		const [first, ...rest] = points;
		const step = 2 * half / last;
		const curves = rest.reduce((line, { x, y }, index) => `${line}C${points[index].x + step * 0.5} ${points[index].y} ${x - step * 0.5} ${y} ${x} ${y}`, String.empty);
		return `M${-half - 9} ${depth}Q${-half - 7} ${first.y * 0.5} ${first.x} ${first.y}${curves}Q${half + 7} ${points[last].y * 0.5} ${half + 9} ${depth}Z`;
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
		snow.update(seconds * (fir.laden ? 0.4 : 2));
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

	reset(): void {
		this.#hat = 0;
		this.#rest = 0;
		this.#fall = new Spring(150, 11);
		this.#crown = new Spring(220, 12);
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
			const { spot: { x, y }, angle, stretch } = ball;
			element.setAttribute("transform", `translate(${x} ${y}) rotate(${angle * 180 / PI}) scale(${ball.radius / 10 * (1 + stretch)} ${ball.radius / 10 * (1 - stretch * 0.7)})`);
		}
	}

	#create(ball: Ball): SVGElement {
		const gBall = Shape.group(this.#gFlights);
		Shape.circle(gBall, 10);
		Shape.path(gBall, "M-7 5Q0 11 7 4Q5 9 0 9Q-5 9 -7 5Z").setAttribute("fill", "#d3dff4");
		this.#elements.set(ball, gBall);
		return gBall;
	}
}
//#endregion

//#region Specks
abstract class Speck {
	#element: SVGElement;
	#age: number = 0;

	constructor(element: SVGElement) {
		if (new.target === Speck) throw new TypeError("Unable to create an instance of an abstract class");
		this.#element = element;
	}

	abstract draw(age: number, seconds: number): string | null;

	remove(): void {
		this.#element.remove();
	}

	update(seconds: number): boolean {
		const age = this.#age + seconds;
		this.#age = age;
		const transform = this.draw(age, seconds);
		if (transform === null) {
			this.remove();
			return false;
		}
		this.#element.setAttribute("transform", transform);
		return true;
	}
}

class Specks {
	#specks: Speck[] = [];

	get count(): number {
		return this.#specks.length;
	}

	push(speck: Speck): void {
		this.#specks.push(speck);
	}

	clear(): void {
		for (const speck of this.#specks.splice(0)) speck.remove();
	}

	update(seconds: number): void {
		this.#specks = this.#specks.filter(speck => speck.update(seconds));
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

class Crumb extends Speck {
	#options: CrumbOptions;
	#x: number;
	#y: number;
	#speedY: number;

	constructor(element: SVGElement, options: CrumbOptions) {
		const { from, speedY, color } = options;
		super(element);
		this.#options = options;
		this.#x = from.x;
		this.#y = from.y;
		this.#speedY = speedY;
		element.setAttribute("fill", color);
	}

	draw(age: number, seconds: number): string | null {
		const { speedX, life, weight } = this.#options;
		if (age >= life) return null;
		this.#speedY += weight * seconds;
		this.#x += speedX * seconds;
		this.#y += this.#speedY * seconds;
		const part = age / life;
		const size = part < 0.7 ? 1 : 1 - (part - 0.7) / 0.3;
		return `translate(${this.#x} ${this.#y}) scale(${size})`;
	}
}

export class Crumbs extends Specks {
	static #limit: number = 90;
	#gCrumbs: SVGGElement;

	constructor(gCrumbs: SVGGElement) {
		super();
		this.#gCrumbs = gCrumbs;
	}

	#add(options: CrumbOptions): void {
		if (this.count >= Crumbs.#limit) return;
		this.push(new Crumb(Shape.circle(this.#gCrumbs, options.radius), options));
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
}
//#endregion

//#region Twinkles
class Twinkle extends Speck {
	#spot: Point;
	#size: Spring = new Spring(140, 8);

	constructor(element: SVGElement, spot: Point) {
		super(element);
		this.#spot = spot;
		this.#size.target = 1;
	}

	draw(age: number, seconds: number): string | null {
		if (age > 15) return null;
		const size = this.#size;
		if (age > 14) size.target = 0;
		size.update(seconds);
		const { x, y } = this.#spot;
		return `translate(${x} ${y}) rotate(${sin(age * 1.7) * 12}) scale(${max(0, size.value) * (0.72 + sin(age * 4) * 0.1)})`;
	}
}

export class Twinkles extends Specks {
	#gTwinkles: SVGGElement;

	constructor(gTwinkles: SVGGElement) {
		super();
		this.#gTwinkles = gTwinkles;
	}

	add(spot: Point): void {
		this.push(new Twinkle(Shape.path(this.#gTwinkles, "M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10Z"), spot));
	}
}
//#endregion

//#region Dents
class Dent extends Speck {
	#spot: Spot;

	constructor(element: SVGElement, spot: Spot) {
		super(element);
		this.#spot = spot;
	}

	draw(age: number): string | null {
		if (age > 9) return null;
		const { x, y, scale } = this.#spot;
		return `translate(${x} ${y}) scale(${scale * min(1, 0.4 + age * 8) * min(1, (9 - age) / 5)})`;
	}
}

export class Dents extends Specks {
	add(gSlot: SVGGElement, spot: Spot): void {
		const gDent = Shape.group(gSlot);
		gSlot.prepend(gDent);
		Shape.path(gDent, "M-17 0C-16 -7 -6 -8 1 -7C10 -8 17 -5 17 1C15 7 6 7 -1 7C-9 8 -17 6 -17 0Z").setAttribute("fill", "#b9c9ea");
		Shape.path(gDent, "M-16 2C-11 -3 -5 -2 0 -3C7 -4 12 -2 16 2C13 7 6 7 -1 7C-9 8 -15 6 -16 2Z").setAttribute("fill", "#d5e1f6");
		this.push(new Dent(gDent, spot));
	}
}
//#endregion

//#region Fish
export class Fish {
	#gFish: SVGGElement;
	#flesh: Warp;
	#time: number | null = null;

	constructor(gFish: SVGGElement) {
		this.#gFish = gFish;
		this.#flesh = new Warp(gFish.getElements(SVGPathElement, "path[data-bone=\"flesh\"]"));
	}

	get delivered(): boolean {
		const time = this.#time;
		return time !== null && time > 1.5;
	}

	give(): void {
		this.#time = 0;
	}

	hide(): void {
		this.#time = null;
		this.#gFish.setAttribute("transform", "scale(0)");
	}

	update(from: Spot, to: Spot, seconds: number): void {
		const before = this.#time;
		if (before === null) return;
		const time = before + seconds;
		this.#time = time;
		const part = min(1, max(0, (time - 0.75) / 0.75));
		const calm = max(0, 1 - max(0, time - 1.5) * 0.35);
		const beat = time > 1.5 ? abs(sin((time - 1.5) * 7)) * calm : 0;
		const { x, y, scale } = from.toward(to, part);
		const size = scale * min(1, time * 4);
		this.#gFish.setAttribute("transform", `translate(${x} ${y - 4 * part * (1 - part) * 70 - beat * 9}) rotate(${part * 368 - 8}) scale(${size})`);
		const swing = part > 0 ? 9 * calm : 3;
		this.#flesh.bend((x, y) => [x, y + sin(time * 24) * swing * (x / 28) * (x / 28)]);
	}
}
//#endregion
