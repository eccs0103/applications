"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Outfit, type Progress } from "../models/progress.js";
import { Spring } from "../models/spring.js";
import { Warp } from "./warp.js";

const { abs, hypot, sqrt, max, min, sin, sign } = Math;
const random = Random.global;

//#region Arm
class Arm {
	#paths: SVGPathElement[] = [];
	#circles: SVGCircleElement[] = [];
	#side: number;
	#x: Spring = new Spring(620, 38);
	#y: Spring = new Spring(620, 38);

	constructor(gArms: Iterable<Element>, side: number) {
		this.#side = side;
		for (const gArm of gArms) {
			this.#paths.push(gArm.getElement(SVGPathElement, "path.edge"), gArm.getElement(SVGPathElement, "path.sleeve"));
			this.#circles.push(...gArm.querySelectorAll("circle"));
			const gBag = gArm.querySelector("g.part");
			if (gBag !== null) gBag.setAttribute("transform", `translate(${side * 37} 84)`);
		}
		this.rest();
		const springX = this.#x;
		const springY = this.#y;
		springX.value = springX.target;
		springY.value = springY.target;
	}

	reach(x: number, y: number): void {
		const shoulder = this.#side * 22;
		const length = max(1, hypot(x - shoulder, y - 54));
		const part = min(1, 48 / length);
		this.#x.target = shoulder + (x - shoulder) * part;
		this.#y.target = 54 + (y - 54) * part;
	}

	rest(): void {
		this.reach(this.#side * 37, 84);
	}

	update(seconds: number): void {
		const springX = this.#x;
		const springY = this.#y;
		springX.update(seconds);
		springY.update(seconds);
		const side = this.#side;
		const x = springX.value;
		const y = springY.value;
		const x1 = side * 22;
		const length = max(1, hypot(x - x1, y - 54));
		const bend = sqrt(max(0, 24 ** 2 - (length / 2) ** 2)) * 1.1;
		const x2 = (x1 + x) / 2 + side * bend * max(0.3, (y - 54) / length);
		const y2 = (54 + y) / 2 + bend * 0.5;
		const outline = `M${x1} 54Q${x2.toFixed(1)} ${y2.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
		for (const path of this.#paths) path.setAttribute("d", outline);
		for (const circle of this.#circles) {
			circle.setAttribute("cx", x.toFixed(1));
			circle.setAttribute("cy", y.toFixed(1));
		}
	}
}
//#endregion

//#region Girl
export enum Mood {
	calm = "calm",
	glad = "glad",
	wow = "wow",
	cold = "cold",
	wink = "wink",
	peace = "peace",
}

export class Girl {
	#gGirl: SVGGElement;
	#gFigure: SVGGElement;
	#gTorso: SVGGElement;
	#gHead: SVGGElement;
	#gazes: readonly Element[];
	#hair: Warp;
	#cloth: Warp;
	#skirt: Warp;
	#left: Arm;
	#right: Arm;
	#lift: Spring = new Spring(260, 15);
	#size: Spring = new Spring(320, 13);
	#side: Spring = new Spring(420, 30);
	#bend: Spring = new Spring(170, 13);
	#nod: Spring = new Spring(150, 11);
	#sway: Spring = new Spring(75, 6);
	#flare: Spring = new Spring(60, 6);
	#lookX: Spring = new Spring(200, 24);
	#lookY: Spring = new Spring(200, 24);
	#time: number = 0;
	#turn: number = 0;
	#throws: number = 0;
	#thrown: number = 0;
	#idle: number = 6;

	constructor(gGirl: SVGGElement) {
		this.#gGirl = gGirl;
		this.#gFigure = gGirl.getElement(SVGGElement, "g.figure");
		this.#gTorso = gGirl.getElement(SVGGElement, "g[data-part='torso']");
		this.#gHead = gGirl.getElement(SVGGElement, "g[data-part='head']");
		this.#gazes = Array.from(gGirl.querySelectorAll("g[data-part='gaze']"));
		this.#hair = new Warp(gGirl.querySelectorAll<SVGPathElement>("path[data-part='hair']"));
		this.#cloth = new Warp(gGirl.querySelectorAll<SVGPathElement>("path[data-part='cloth']"));
		this.#skirt = new Warp(gGirl.querySelectorAll<SVGPathElement>("path[data-part='skirt']"));
		this.#left = new Arm(gGirl.querySelectorAll("g[data-part='arm'].left"), -1);
		this.#right = new Arm(gGirl.querySelectorAll("g[data-part='arm'].right"), 1);
		const side = this.#side;
		side.value = 1;
		side.target = 1;
	}

	get center(): DOMPoint {
		return this.#place(0, 11);
	}

	get mouth(): DOMPoint {
		return this.#place(this.#side.target * 10, 26);
	}

	#place(x: number, y: number): DOMPoint {
		const gGirl = this.#gGirl;
		const svgScene = ReferenceError.suppress(gGirl.ownerSVGElement, "The girl is not in a scene");
		const outer = ReferenceError.suppress(svgScene.getScreenCTM(), "The scene of the girl is not visible");
		const inner = ReferenceError.suppress(gGirl.getScreenCTM(), "The scene of the girl is not visible");
		return new DOMPoint(x, y).matrixTransform(outer.inverse().multiply(inner));
	}

	move(gHost: SVGGElement): void {
		gHost.appendChild(this.#gGirl);
	}

	holds(target: Element): boolean {
		return this.#gGirl.contains(target);
	}

	wear(progress: Progress): void {
		const { dataset } = this.#gGirl;
		const { outfit, fullLips } = progress;
		dataset.face = fullLips ? "full" : "soft";
		if (dataset.outfit === outfit) return;
		dataset.outfit = outfit;
		this.#replay("dressed");
		this.#flare.push(260);
		this.#idle = 3;
	}

	look(point: DOMPoint): void {
		const { x, y } = this.center;
		const dx = point.x - x;
		const dy = point.y - y;
		const length = max(1, hypot(dx, dy));
		this.#lookX.target = dx / length * 2.4 * this.#side.target;
		this.#lookY.target = dy / length * 2.6;
		this.#nod.target = dy / length * -5;
	}

	get praying(): boolean {
		return this.#gGirl.dataset.mood === Mood.peace;
	}

	async pray(target: DOMPoint): Promise<DOMPoint> {
		this.look(target);
		this.#idle = 12;
		this.#left.reach(-4, 63);
		this.#right.reach(4, 63);
		await Promise.asTimeout(350);
		void this.feel(Mood.peace, 6000);
		void this.#rise();
		await Promise.asTimeout(650);
		return this.#place(0, 58);
	}

	async #rise(): Promise<void> {
		const throws = this.#throws;
		const nod = this.#nod;
		nod.target = 8;
		await this.#calm(6000);
		if (throws !== this.#throws) return;
		nod.target = 0;
		void this.feel(Mood.glad, 1400);
	}

	async toss(target: DOMPoint): Promise<DOMPoint> {
		const size = this.#size;
		if (this.praying) void this.feel(Mood.calm, 0);
		const count = ++this.#throws;
		const { dataset } = this.#gGirl;
		const { x } = this.center;
		const side = target.x < x ? -1 : 1;
		this.#side.target = side;
		this.look(target);
		dataset.pose = "toss";
		const right = this.#right;
		const left = this.#left;
		const bend = this.#bend;
		const quick = performance.now() - this.#thrown < 450;
		this.#idle = 7;
		if (!quick) {
			right.reach(46, 102);
			bend.target = 13;
			size.target = -0.1;
			await Promise.asTimeout(110);
		}
		dataset.hold = "snow";
		right.reach(30, -16);
		left.reach(-58, 40);
		bend.target = -11;
		size.target = 0.03;
		await Promise.asTimeout(quick ? 60 : 120);
		right.reach(70, 16);
		bend.target = 13;
		this.#sway.push(-240);
		await Promise.asTimeout(55);
		delete dataset.hold;
		this.#thrown = performance.now();
		void this.#follow(count);
		return this.#place(side * 62, 14);
	}

	async #follow(count: number): Promise<void> {
		const left = this.#left;
		const right = this.#right;
		right.reach(52, 82);
		left.reach(-46, 66);
		this.#size.target = 0;
		await Promise.asTimeout(230);
		if (count !== this.#throws) return;
		this.#bend.target = 0;
		left.rest();
		right.rest();
		await Promise.asTimeout(170);
		if (count !== this.#throws) return;
		this.#gGirl.dataset.pose = "stand";
	}

	async feel(mood: Mood, duration: number): Promise<void> {
		const { dataset } = this.#gGirl;
		dataset.mood = mood;
		const turn = ++this.#turn;
		await Promise.asTimeout(duration);
		if (turn !== this.#turn) return;
		dataset.mood = Mood.calm;
	}

	async cover(): Promise<void> {
		const nod = this.#nod;
		const left = this.#left;
		const right = this.#right;
		const { classList } = this.#gGirl;
		void this.feel(Mood.wow, 1300);
		classList.add("covered");
		this.#size.push(-5);
		nod.push(-160);
		left.reach(-58, 60);
		right.reach(58, 60);
		await Promise.asTimeout(1250);
		void this.feel(Mood.cold, 520);
		for (let count = 0; count < 6; count++) {
			const push = count % 2 === 0 ? 1 : -1;
			this.#bend.push(push * 300);
			nod.push(push * -260);
			this.#sway.push(push * 520);
			if (count === 2) classList.remove("covered");
			await Promise.asTimeout(85);
		}
		left.rest();
		right.rest();
		void this.feel(Mood.glad, 1200);
	}

	cheer(): void {
		if (this.praying) return;
		void this.feel(Mood.glad, 1500);
		void this.#jump(2);
	}

	async #jump(count: number): Promise<void> {
		const size = this.#size;
		const left = this.#left;
		const right = this.#right;
		const throws = this.#throws;
		const { dataset } = this.#gGirl;
		size.target = -0.12;
		await Promise.asTimeout(110);
		size.target = 0;
		dataset.pose = "toss";
		left.reach(-50, 14);
		right.reach(50, 14);
		for (let index = 0; index < count; index++) {
			this.#lift.push(-330);
			size.push(2.4);
			this.#flare.push(170);
			await Promise.asTimeout(300);
			size.push(-2);
		}
		if (throws !== this.#throws) return;
		left.rest();
		right.rest();
		dataset.pose = "stand";
	}

	twirl(): void {
		void this.feel(random.boolean() ? Mood.wink : Mood.glad, 1300);
		this.#replay("twirled");
		this.#lift.push(-190);
		this.#flare.push(420);
		this.#left.reach(-62, 62);
		this.#right.reach(62, 62);
		void this.#calm(620);
	}

	async #free(duration: number): Promise<boolean> {
		const throws = this.#throws;
		await Promise.asTimeout(duration);
		return throws === this.#throws;
	}

	async #calm(duration: number): Promise<void> {
		if (!await this.#free(duration)) return;
		this.#left.rest();
		this.#right.rest();
		this.#gGirl.dataset.pose = "stand";
	}

	async bow(): Promise<void> {
		const size = this.#size;
		const bend = this.#bend;
		const nod = this.#nod;
		void this.feel(Mood.glad, 1600);
		this.#left.reach(-52, 84);
		this.#right.reach(52, 84);
		size.target = -0.08;
		bend.target = 7;
		nod.target = 9;
		await Promise.asTimeout(1100);
		size.target = 0;
		bend.target = 0;
		nod.target = 0;
		void this.#calm(0);
	}

	async #fidget(): Promise<void> {
		const bend = this.#bend;
		const nod = this.#nod;
		const lookX = this.#lookX;
		const lookY = this.#lookY;
		const { dataset } = this.#gGirl;
		const left = this.#left;
		const right = this.#right;
		if (dataset.outfit === Outfit.summer) {
			void this.feel(Mood.cold, 1500);
			left.reach(14, 66);
			right.reach(-14, 66);
			for (let count = 0; count < 12; count++) {
				bend.push(count % 2 === 0 ? 90 : -90);
				if (!await this.#free(110)) return;
			}
			return this.#calm(0);
		}
		switch (random.item([0, 1, 2, 3])) {
		case 0:
			for (let count = 0; count < 7; count++) {
				left.reach(-7, 62 + count % 2 * 7);
				right.reach(7, 69 - count % 2 * 7);
				if (!await this.#free(140)) return;
			}
			return this.#calm(0);
		case 1:
			dataset.pose = "toss";
			void this.feel(Mood.glad, 1500);
			for (let count = 0; count < 6; count++) {
				right.reach(count % 2 === 0 ? 52 : 68, 12);
				if (!await this.#free(170)) return;
			}
			return this.#calm(0);
		case 2:
			lookY.target = -3;
			nod.target = 9;
			if (!await this.#free(1600)) return;
			lookY.target = 0;
			nod.target = 0;
			return;
		default:
			bend.target = 5;
			lookX.target = -2.4;
			if (!await this.#free(900)) return;
			bend.target = -5;
			lookX.target = 2.4;
			if (!await this.#free(900)) return;
			bend.target = 0;
			lookX.target = 0;
		}
	}

	update(seconds: number): void {
		this.#idle -= seconds;
		if (this.#idle < 0) {
			this.#idle = random.number(6, 11);
			void this.#fidget();
		}
		const time = this.#time += seconds;
		const lift = this.#lift;
		const size = this.#size;
		const side = this.#side;
		const bend = this.#bend;
		const nod = this.#nod;
		const sway = this.#sway;
		const flare = this.#flare;
		const lookX = this.#lookX;
		const lookY = this.#lookY;
		for (const spring of [lift, size, side, bend, nod, sway, flare, lookX, lookY]) spring.update(seconds);
		if (lift.value > 0) lift.value = 0;
		const angle = bend.value;
		sway.target = -(angle + nod.value) * 0.9 + sin(time * 0.9) * 2.4 * side.target;
		const grow = size.value + sin(time * 2.1) * 0.007;
		const width = max(0.08, abs(side.value)) * (sign(side.value) || 1) * (1 - grow * 0.6);
		this.#gFigure.setAttribute("transform", `translate(0 ${(151 + lift.value).toFixed(2)}) scale(${width.toFixed(3)} ${(1 + grow).toFixed(3)}) translate(0 -151)`);
		this.#gTorso.setAttribute("transform", `rotate(${angle.toFixed(2)} 0 92)`);
		this.#gHead.setAttribute("transform", `rotate(${(nod.value - angle * 0.4).toFixed(2)} 0 36)`);
		const gaze = `translate(${lookX.value.toFixed(2)} ${lookY.value.toFixed(2)})`;
		for (const gGaze of this.#gazes) gGaze.setAttribute("transform", gaze);
		this.#left.update(seconds);
		this.#right.update(seconds);
		const swing = sway.value;
		const open = flare.value * 0.12 - lift.value * 0.1;
		this.#hair.bend((x, y) => {
			if (y < 0) return [x, y];
			const part = (y / 90) ** 2;
			return [x + (swing * 0.8 + sin(time * 1.7 + y * 0.05) * 1.2 + sign(x) * open) * part, y - (abs(swing) * 0.12 + open * 0.5) * part];
		});
		this.#cloth.bend((x, y) => {
			const part = max(0, (y - 50) / 36) ** 2;
			return [x + (swing * 0.9 + sin(time * 2.6) * 1.6) * part, y - abs(swing) * 0.3 * part];
		});
		this.#skirt.bend((x, y) => {
			const part = max(0, (y - 72) / 60);
			return [x * (1 + open * 0.02 * part) + (swing * 0.35 + sin(time * 1.6 + x * 0.06) * 1.1) * part, y - open * 0.25 * part];
		});
	}

	#replay(name: string): void {
		const gGirl = this.#gGirl;
		const { classList } = gGirl;
		classList.remove(name);
		void gGirl.getBBox();
		classList.add(name);
	}
}
//#endregion
