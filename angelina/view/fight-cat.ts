"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Act, Fur, Spot, type Point, type Rival } from "../models/cat-fight.js";
import { Spring } from "../models/spring.js";
import { Warp } from "./warp.js";

const { sin, cos, PI, max, min, abs, trunc } = Math;
const random = Random.global;

//#region Stance
export enum Joint {
	neck = "neck",
	lean = "lean",
	tilt = "tilt",
	gazeX = "gazeX",
	gazeY = "gazeY",
	earLeft = "earLeft",
	earRight = "earRight",
	leftX = "leftX",
	leftY = "leftY",
	rightX = "rightX",
	rightY = "rightY",
	squash = "squash",
	roll = "roll",
	slide = "slide",
	hat = "hat",
	lump = "lump",
	stars = "stars",
	flag = "flag",
	doze = "doze",
	puff = "puff",
	curl = "curl",
	ball = "ball",
}

export enum Eyes {
	open = "open",
	wide = "wide",
	shut = "shut",
	glad = "glad",
	mad = "mad",
	half = "half",
	sad = "sad",
	wink = "wink",
	dizzy = "dizzy",
}

export enum Lips {
	calm = "calm",
	open = "open",
	grin = "grin",
	frown = "frown",
	flat = "flat",
	tongue = "tongue",
}

export interface Stance extends Partial<Record<Joint, number>> {
	eyes?: Eyes;
	lips?: Lips;
	shake?: number;
	hop?: number;
	ripple?: number;
	planted?: boolean;
}

interface Tension {
	stiffness: number;
	damping: number;
}

export interface Build {
	shoulder: number;
	hip: number;
	tail: number;
	thickness: number;
	ball: number;
}
//#endregion

//#region Cat figure
export abstract class CatFigure {
	static #soft: Tension = { stiffness: 170, damping: 15 };
	static #tensions: ReadonlyMap<Joint, Tension> = new Map([
		[Joint.neck, { stiffness: 320, damping: 17 }],
		[Joint.lean, { stiffness: 190, damping: 11 }],
		[Joint.tilt, { stiffness: 210, damping: 13 }],
		[Joint.earLeft, { stiffness: 380, damping: 10 }],
		[Joint.earRight, { stiffness: 380, damping: 10 }],
		[Joint.leftX, { stiffness: 340, damping: 21 }],
		[Joint.leftY, { stiffness: 340, damping: 21 }],
		[Joint.rightX, { stiffness: 420, damping: 23 }],
		[Joint.rightY, { stiffness: 420, damping: 23 }],
		[Joint.squash, { stiffness: 420, damping: 11 }],
		[Joint.hat, { stiffness: 300, damping: 13 }],
		[Joint.lump, { stiffness: 260, damping: 13 }],
		[Joint.puff, { stiffness: 240, damping: 12 }],
		[Joint.ball, { stiffness: 220, damping: 15 }],
	]);
	#gCat: SVGGElement;
	#build: Build;
	#springs: ReadonlyMap<Joint, Spring>;
	#bones: ReadonlyMap<string, SVGElement>;
	#torso: Warp;
	#cloth: Warp;
	#stars: readonly SVGPathElement[];
	#naps: readonly SVGPathElement[];
	#act: Act = Act.hidden;
	#blink: number = random.number(1, 4);
	#clock: number = random.number(0, 10);

	constructor(gCat: SVGGElement, build: Build) {
		if (new.target === CatFigure) throw new TypeError("Unable to create an instance of an abstract class");
		this.#gCat = gCat;
		this.#build = build;
		this.#springs = new Map(Object.values(Joint).map((joint) => {
			const { stiffness, damping } = CatFigure.#tensions.get(joint) ?? CatFigure.#soft;
			return [joint, new Spring(stiffness, damping)];
		}));
		this.#bones = new Map(Array.from(gCat.getElements(SVGElement, "[data-bone]"), element => [element.dataset.bone ?? String.empty, element]));
		this.#torso = new Warp(gCat.getElements(SVGPathElement, "path[data-warp]"));
		this.#cloth = new Warp(gCat.getElements(SVGPathElement, "path[data-bone=\"cloth\"]"));
		this.#stars = Array.from(gCat.getElements(SVGPathElement, "g[data-bone=\"stars\"] path"));
		this.#naps = Array.from(gCat.getElements(SVGPathElement, "g[data-bone=\"doze\"] path"));
	}

	get element(): SVGGElement {
		return this.#gCat;
	}

	get paw(): Point {
		const lean = this.#at(Joint.lean);
		return { x: this.#at(Joint.leftX) + lean, y: this.#at(Joint.leftY) - this.#at(Joint.neck) };
	}

	#bone(name: string): SVGElement {
		const bone = this.#bones.get(name);
		if (bone === undefined) throw new ReferenceError(`The cat has no bone '${name}'`);
		return bone;
	}

	#spring(joint: Joint): Spring {
		const spring = this.#springs.get(joint);
		if (spring === undefined) throw new ReferenceError(`The cat has no joint '${joint}'`);
		return spring;
	}

	#at(joint: Joint): number {
		return this.#spring(joint).value;
	}

	push(joint: Joint, speed: number): void {
		this.#spring(joint).push(speed);
	}

	poke(): void {
		this.push(Joint.squash, 4);
		this.push(Joint.earLeft, -300);
		this.push(Joint.earRight, 300);
	}

	//#region Acts
	hidden(rival: Rival): Stance {
		void rival;
		return {};
	}

	abstract reveal(rival: Rival): Stance;

	peek({ time }: Rival): Stance {
		return { gazeX: sin(time * 9) * 5, gazeY: -1 };
	}

	abstract wind(rival: Rival): Stance;

	abstract throw(rival: Rival): Stance;

	abstract capped(rival: Rival): Stance;

	abstract knocked(rival: Rival): Stance;

	dizzy({ time, part }: Rival): Stance {
		const fade = min(1, (1 - part) * 4);
		return { lean: cos(time * 5) * 13 * fade, tilt: sin(time * 5) * 17 * fade, earLeft: -24, earRight: 24, leftX: -20, leftY: 22, rightX: 20, rightY: 22, stars: fade, eyes: Eyes.dizzy, lips: Lips.open };
	}

	buried({ time, part }: Rival): Stance {
		if (part > 0.82) return { lump: 0, eyes: Eyes.wide, lips: Lips.open, squash: -0.12 };
		return { lump: 1, shake: part > 0.55 ? sin(time * 46) * 5 : 0, eyes: Eyes.wide };
	}

	abstract laugh(rival: Rival): Stance;

	flinch({ time }: Rival): Stance {
		return { earLeft: -46, earRight: 46, leftX: -11, leftY: -26, rightX: 11, rightY: -26, squash: 0.08, shake: sin(time * 40) * 1.2, eyes: Eyes.shut, lips: Lips.flat };
	}

	abstract hope(rival: Rival): Stance;

	flat({ time }: Rival): Stance {
		if (time < 1.15) return { neck: 34, squash: 0.84, earLeft: -50, earRight: 50, leftX: -30, leftY: 26, rightX: 30, rightY: 26, eyes: Eyes.dizzy, lips: Lips.tongue };
		return { neck: 62, squash: -0.06, eyes: Eyes.wide, lips: Lips.open };
	}

	abstract cheer(rival: Rival): Stance;

	abstract surrender(rival: Rival): Stance;

	abstract asleep(rival: Rival): Stance;

	mercy(rival: Rival): Stance {
		return { ...this.asleep(rival), eyes: Eyes.wink, lips: Lips.flat, doze: 0 };
	}

	abstract puzzled(rival: Rival): Stance;

	peer({ time }: Rival): Stance {
		return { neck: 74, lean: -14, tilt: -6, gazeX: -6 + sin(time * 5) * 3, gazeY: 2, earLeft: 14, earRight: -14, rightX: 9, rightY: -33, eyes: Eyes.open, lips: Lips.flat, puff: 0.1 };
	}

	walk({ leap, heading }: Rival): Stance {
		const air = 4 * leap * (1 - leap);
		return { lean: heading * 9, tilt: heading * (4 - 14 * leap), gazeX: heading * 4, squash: leap === 0 ? 0.2 : -0.16 * air, earLeft: -26 * leap, earRight: 26 * leap, leftX: -11 + heading * 9 * air, rightX: 11 + heading * 9 * air, curl: 0.4 + leap };
	}

	sniff({ time }: Rival): Stance {
		if (time > 1.5) return { lean: -8, tilt: -10, gazeX: -5, gazeY: -3, curl: 1.5, eyes: Eyes.sad, lips: Lips.calm };
		const nose = max(0, sin(time * 17));
		return { neck: 34 - nose * 3, lean: -20 - nose * 4, tilt: -14, gazeX: -6, gazeY: 3 - nose * 2, earLeft: 16, earRight: -16, curl: 1.4, eyes: Eyes.open, lips: Lips.flat };
	}

	sit(rival: Rival): Stance {
		void rival;
		return { gazeX: 5, gazeY: 1, earLeft: -14, earRight: 14, eyes: Eyes.half, lips: Lips.flat };
	}

	bow({ part }: Rival): Stance {
		const depth = sin(min(1, part * 1.25) * PI);
		return { neck: 38 - 16 * depth, lean: -10 * depth, tilt: -16 * depth, gazeY: 5 * depth, squash: 0.1 * depth, earLeft: -30 * depth, earRight: 30 * depth, eyes: depth > 0.3 ? Eyes.shut : Eyes.half, lips: Lips.flat };
	}

	gift(rival: Rival): Stance {
		return this.sit(rival);
	}

	abstract purr(rival: Rival): Stance;
	//#endregion

	#pose(rival: Rival): Stance {
		switch (rival.act) {
		case Act.hidden: return this.hidden(rival);
		case Act.reveal: return this.reveal(rival);
		case Act.peek: return this.peek(rival);
		case Act.wind: return this.wind(rival);
		case Act.throw: return this.throw(rival);
		case Act.capped: return this.capped(rival);
		case Act.knocked: return this.knocked(rival);
		case Act.dizzy: return this.dizzy(rival);
		case Act.buried: return this.buried(rival);
		case Act.laugh: return this.laugh(rival);
		case Act.flinch: return this.flinch(rival);
		case Act.hope: return this.hope(rival);
		case Act.flat: return this.flat(rival);
		case Act.cheer: return this.cheer(rival);
		case Act.surrender: return this.surrender(rival);
		case Act.asleep: return rival.moving ? { ...this.walk(rival), flag: 1 } : this.asleep(rival);
		case Act.mercy: return this.mercy(rival);
		case Act.puzzled: return this.puzzled(rival);
		case Act.peer: return this.peer(rival);
		case Act.walk: return this.walk(rival);
		case Act.sniff: return this.sniff(rival);
		case Act.sit: return this.sit(rival);
		case Act.bow: return this.bow(rival);
		case Act.gift: return this.gift(rival);
		case Act.purr: return this.purr(rival);
		default: throw new TypeError(`Invalid '${rival.act}' act`);
		}
	}

	#rest({ home, rise }: Rival): Stance {
		const neck = 14 + 48 * rise;
		if (!home) return { neck, leftX: -10, leftY: neck - 7, rightX: 10, rightY: neck - 7, curl: 1 };
		if (rise > 0.6) return { neck, leftX: -16, leftY: 14, rightX: 16, rightY: 14, curl: 0.6 };
		return { neck, leftX: -13, leftY: 8, rightX: 13, rightY: 8, curl: 0.8 };
	}

	#startle(act: Act): void {
		switch (act) {
		case Act.capped:
			this.push(Joint.neck, -520);
			this.push(Joint.squash, 4.5);
			this.push(Joint.hat, 9);
			return this.push(Joint.tilt, random.boolean() ? 260 : -260);
		case Act.knocked:
			this.push(Joint.lean, 260);
			this.push(Joint.squash, 5);
			return this.push(Joint.puff, 12);
		case Act.flat: return this.push(Joint.squash, 9);
		case Act.flinch: return this.push(Joint.neck, -200);
		case Act.reveal:
		case Act.peek: return this.push(Joint.squash, -2.4);
		case Act.throw: return this.push(Joint.squash, -4);
		}
	}

	update(rival: Rival, seconds: number): void {
		const { act, spot } = rival;
		if (act !== this.#act) {
			this.#act = act;
			this.#startle(act);
		}
		this.#clock += seconds;
		const stance: Stance = { ...this.#rest(rival), ...this.#pose(rival) };
		for (const [joint, spring] of this.#springs) {
			spring.target = stance[joint] ?? 0;
			spring.update(seconds);
		}
		this.#gCat.setAttribute("transform", `translate(${spot.x} ${spot.y}) scale(${spot.scale})`);
		this.#look(stance, seconds);
		this.#draw(rival, stance);
	}

	#look(stance: Stance, seconds: number): void {
		const { eyes = Eyes.open, lips = Lips.calm } = stance;
		let blink = this.#blink - seconds;
		if (blink < -0.12) blink = random.number(1.6, 4.5);
		this.#blink = blink;
		const { dataset } = this.#bone("face");
		dataset.eyes = eyes === Eyes.open && blink < 0 ? Eyes.shut : eyes;
		dataset.lips = lips;
	}

	#draw(rival: Rival, stance: Stance): void {
		const { shake = 0, hop = 0, ripple = 0, planted = false } = stance;
		const clock = this.#clock;
		const { leap, leaving, arriving, bound, camp } = rival;
		const high = leaving || (arriving && bound === camp.post);
		const air = 4 * leap * (1 - leap) * (high ? 70 : 30) + hop;
		const squash = min(0.88, this.#at(Joint.squash) + sin(clock * 2.6) * 0.012);
		this.#bone("rig").setAttribute("transform", `translate(${this.#at(Joint.slide)} ${-air}) rotate(${this.#at(Joint.roll)}) scale(${1 + squash * 0.55} ${1 - squash})`);
		const neck = max(6, this.#at(Joint.neck));
		const lean = this.#at(Joint.lean);
		const thin = max(0.8, min(1.12, 1.25 - neck * 0.0066));
		this.#torso.bend((x, y) => {
			const height = -y / 38;
			return [x * thin + lean * height * height + sin(height * 5 - clock * 24) * ripple * min(1, height), y * neck / 38];
		});
		this.#bone("feet").setAttribute("transform", `scale(${thin} 1)`);
		const tilt = this.#at(Joint.tilt) + lean * 0.35 + shake;
		this.#bone("head").setAttribute("transform", `translate(${lean} ${-neck}) rotate(${tilt}) translate(0 -16)`);
		this.#bone("face").setAttribute("transform", `translate(${this.#at(Joint.gazeX)} ${this.#at(Joint.gazeY)})`);
		this.#ear("left", this.#at(Joint.earLeft) - shake * 0.8 + sin(clock * 1.3) * 2);
		this.#ear("right", this.#at(Joint.earRight) - shake * 0.8 + sin(clock * 1.7) * 2);
		const hat = max(0, this.#at(Joint.hat));
		this.#bone("hat").setAttribute("transform", `translate(0 ${-6 * (1 - hat)}) scale(${min(1.25, hat * 1.05)} ${hat})`);
		this.#limb("left", { x: this.#at(Joint.leftX), y: this.#at(Joint.leftY) });
		this.#limb("right", { x: this.#at(Joint.rightX), y: this.#at(Joint.rightY) });
		this.#tail(rival, neck);
		this.#props(planted, neck);
		const bell = this.#bones.get("bell");
		if (bell !== undefined) bell.setAttribute("transform", `translate(${lean * 0.95} ${-neck * 0.93})`);
	}

	#ear(name: string, angle: number): void {
		const gEar = this.#bone(name);
		const { x = "0", y = "0" } = gEar.dataset;
		gEar.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
	}

	#limb(name: string, { x, y }: Point): void {
		const lean = this.#at(Joint.lean);
		const neck = max(6, this.#at(Joint.neck));
		const { shoulder } = this.#build;
		const side = name === "left" ? -1 : 1;
		const startX = side * shoulder + lean * 0.8;
		const startY = 6 - neck;
		const endX = x + lean;
		const endY = y - neck;
		const bend = side * max(0, 26 - abs(endX - startX) - abs(endY - startY) * 0.4) * 0.6;
		this.#bone(`arm-${name}`).setAttribute("d", `M${startX} ${startY}Q${(startX + endX) / 2 + bend} ${(startY + endY) / 2 + 4} ${endX} ${endY}`);
		this.#bone(`paw-${name}`).setAttribute("transform", `translate(${endX} ${endY})`);
	}

	#tail(rival: Rival, neck: number): void {
		const clock = this.#clock;
		const { hip, tail, thickness } = this.#build;
		const curl = this.#at(Joint.curl);
		const width = thickness * max(0.6, 1 + this.#at(Joint.puff));
		const left: string[] = [];
		const right: string[] = [];
		let x = hip * 0.7;
		let y = -8;
		let angle = 0.35 - (rival.home ? neck * 0.008 : 0);
		for (let index = 0; index <= 8; index++) {
			const part = index / 8;
			const half = width * (index === 0 ? 0.8 : 1) * (part > 0.85 ? 0.72 : 1);
			left.push(`${x + sin(angle) * half} ${y - cos(angle) * half}`);
			right.push(`${x - sin(angle) * half} ${y + cos(angle) * half}`);
			angle -= (0.16 + curl * 0.16) + sin(clock * 3.1 - index * 0.55) * 0.11 * part;
			x += cos(angle) * tail / 8;
			y += sin(angle) * tail / 8;
		}
		this.#bone("tail").setAttribute("d", `M${left.join("L")}Q${x + cos(angle) * width} ${y + sin(angle) * width} ${right.reverse().join("L")}Z`);
	}

	#props(planted: boolean, neck: number): void {
		const clock = this.#clock;
		const { ball } = this.#build;
		const lean = this.#at(Joint.lean);
		const left = this.#at(Joint.leftY);
		const rightX = this.#at(Joint.rightX);
		const rightY = this.#at(Joint.rightY);
		const size = max(0, this.#at(Joint.ball)) * ball / 10;
		const both = ball > 12;
		this.#bone("held").setAttribute("transform", `translate(${(both ? 0 : rightX) + lean} ${(both ? min(left, rightY) - ball * 0.8 : rightY - 8) - neck}) rotate(${clock * 80}) scale(${size})`);
		this.#bone("lump").setAttribute("transform", `translate(${lean} ${32 - neck}) scale(${max(0, this.#at(Joint.lump))})`);
		const stars = max(0, this.#at(Joint.stars));
		for (const [index, star] of this.#stars.entries()) {
			const angle = clock * 5 + index * 2 * PI / 3;
			star.setAttribute("transform", `translate(${lean + cos(angle) * 32 * stars} ${-neck - 48 + sin(angle) * 9}) scale(${stars * (0.75 + sin(angle) * 0.25)})`);
		}
		const doze = max(0, this.#at(Joint.doze));
		for (const [index, nap] of this.#naps.entries()) {
			const part = (clock * 0.32 + index / 3) % 1;
			nap.setAttribute("transform", `translate(${-18 - part * 24 + sin(part * 9) * 4} ${-62 - part * 46}) scale(${doze * (0.4 + part * 0.8)})`);
			nap.setAttribute("opacity", String(min(1, (1 - part) * 2)));
		}
		const flag = max(0, this.#at(Joint.flag));
		const place = planted ? "translate(40 -4)" : `translate(${rightX + lean} ${rightY - neck}) rotate(${sin(clock * 7) * 14})`;
		this.#bone("flag").setAttribute("transform", `${place} scale(${flag})`);
		if (flag > 0.01) this.#cloth.bend((x, y) => [x, y + sin(x * 0.2 - clock * 8) * x * 0.12]);
	}
}
//#endregion

//#region Ginger figure
export class GingerFigure extends CatFigure {
	constructor(gCat: SVGGElement) {
		super(gCat, { shoulder: 14, hip: 30, tail: 62, thickness: 5, ball: 8.5 });
	}

	reveal({ time }: Rival): Stance {
		if (time < 0.35) return { squash: 0.12, eyes: Eyes.shut };
		return { lean: -4, tilt: 9, gazeY: -4, leftX: -36, leftY: -12, rightX: 36, rightY: -12, earLeft: -8, earRight: 8, eyes: Eyes.shut, lips: Lips.grin, curl: 1.4 };
	}

	wind({ part }: Rival): Stance {
		if (part > 0.92) return { ...this.#pitch(), ball: 1 };
		if (part < 0.62) {
			const angle = part / 0.62 * 4 * PI - 0.6;
			return { lean: 5, tilt: 8, gazeX: -3, gazeY: -4, leftX: -34, leftY: 0, rightX: 14 + cos(angle) * 24, rightY: -6 + sin(angle) * 26, ball: min(1, part * 3), eyes: Eyes.shut, lips: Lips.flat };
		}
		return { neck: 56, lean: 17, tilt: -8, gazeX: -6, leftX: -34, leftY: -4, rightX: 30, rightY: -22, squash: 0.12, shake: sin(part * 90) * 1.5, ball: 1, earLeft: 18, earRight: -18, eyes: Eyes.mad, lips: Lips.tongue };
	}

	throw({ time }: Rival): Stance {
		if (time < 0.22) return this.#pitch();
		const clap = sin(time * 26) * 6;
		return { tilt: 5, gazeY: -3, leftX: -7, leftY: 6 + clap, rightX: 7, rightY: 6 - clap, eyes: Eyes.shut, lips: Lips.calm };
	}

	capped({ time }: Rival): Stance {
		if (time < 0.5) return { hat: 1, eyes: Eyes.wide, lips: Lips.open };
		if (time < 1.05) return { hat: 1, eyes: Eyes.half, lips: Lips.flat };
		return { hat: max(0, 1 - (time - 1.05) * 1.6), lean: 7, tilt: 17, gazeX: 9, gazeY: -5, earLeft: -28, earRight: 28, leftX: -6, leftY: 16, rightX: 8, rightY: 18, eyes: Eyes.shut, lips: Lips.frown };
	}

	knocked({ time }: Rival): Stance {
		if (time < 0.3) return { neck: 56, lean: 26, tilt: 10, leftX: -30, leftY: -18, rightX: 26, rightY: -22, eyes: Eyes.wide, lips: Lips.open, puff: 0.9 };
		if (time < 0.85) return { neck: 50 - (time - 0.3) * 30, lean: 14, tilt: 24, leftX: -2, leftY: 14, rightX: 6, rightY: 16, eyes: Eyes.shut, lips: Lips.open, puff: 0.3 };
		return { neck: 16, lean: 12, tilt: 26, leftX: -10, leftY: -54 + sin(time * 34) * 2, rightX: 6, rightY: 12, eyes: Eyes.shut, lips: Lips.tongue };
	}

	laugh({ time }: Rival): Stance {
		return { neck: 60 + abs(sin(time * 13)) * 5, lean: 5, tilt: 12 + sin(time * 13) * 4, gazeY: -4, leftX: -40, leftY: -4 + sin(time * 13) * 3, rightX: 4, rightY: 22, earLeft: -12, earRight: 12, eyes: Eyes.glad, lips: Lips.grin };
	}

	hope({ time }: Rival): Stance {
		return { lean: -5, tilt: sin(time * 2.4) * 11, gazeX: -4, gazeY: 1, leftX: -5, leftY: 10, rightX: 5, rightY: 10, earLeft: -22, earRight: 22, eyes: Eyes.sad, lips: Lips.calm };
	}

	cheer({ time }: Rival): Stance {
		const turn = time % 2.4;
		if (turn < 0.9) return { lean: -4, tilt: 10, gazeY: -5, leftX: -38, leftY: -22 + sin(time * 12) * 3, rightX: 38, rightY: -22 - sin(time * 12) * 3, eyes: Eyes.glad, lips: Lips.grin, hop: abs(sin(time * 9)) * 7 };
		return { neck: 50, lean: -16, tilt: -20, gazeY: 5, leftX: -4, leftY: 16, rightX: 36, rightY: -10, eyes: Eyes.shut, lips: Lips.calm };
	}

	surrender({ part }: Rival): Stance {
		if (part < 0.75) return { neck: 58, lean: 8 + part * 12, tilt: 16, leftX: -4, leftY: -30, rightX: 24, rightY: -36, flag: 1, eyes: Eyes.shut, lips: Lips.open };
		return { neck: 52, lean: 26, tilt: 26, leftX: -8, leftY: -34, rightX: 30, rightY: -30, flag: 1, eyes: Eyes.shut, lips: Lips.tongue };
	}

	asleep({ time }: Rival): Stance {
		if (time > 4 && time % 6 < 0.9) return { ...this.#faint(), eyes: Eyes.wink, lips: Lips.flat };
		return this.#faint();
	}

	#pitch(): Stance {
		return { lean: -19, tilt: -8, gazeX: -7, leftX: 10, leftY: 24, rightX: -30, rightY: 14, eyes: Eyes.mad, lips: Lips.open };
	}

	#faint(): Stance {
		return { neck: 40, roll: -84, slide: 32, tilt: -6, leftX: -26, leftY: 2, rightX: 28, rightY: -2, flag: 1, planted: true, eyes: Eyes.shut, lips: Lips.tongue, earLeft: -14, earRight: 14, curl: 0 };
	}

	puzzled({ time }: Rival): Stance {
		const side = sin(time * 2.6) > 0 ? 1 : -1;
		return { tilt: side * 13, gazeX: side * 7, earLeft: side * 20, earRight: side * 4, eyes: Eyes.open, lips: Lips.flat };
	}

	bow(rival: Rival): Stance {
		const { part } = rival;
		if (part < 0.3) return { tilt: 14, gazeX: 8, gazeY: -4, earLeft: -26, earRight: 26, eyes: Eyes.shut, lips: Lips.frown };
		if (part < 0.5) return { tilt: 12, gazeX: 6, gazeY: -3, earLeft: -20, earRight: 20, eyes: Eyes.half, lips: Lips.frown };
		const depth = sin(min(1, (part - 0.5) * 2.4) * PI);
		return { neck: 38 - 18 * depth, lean: -8 * depth, tilt: -18 * depth, gazeY: 5 * depth, eyes: Eyes.mad, lips: Lips.flat };
	}

	sit(rival: Rival): Stance {
		void rival;
		return { tilt: 8, gazeX: 8, gazeY: -2, earLeft: -22, earRight: 22, eyes: Eyes.half, lips: Lips.frown };
	}

	gift({ time }: Rival): Stance {
		if (time < 0.35) return { lean: 8, tilt: 10, gazeX: 8, leftX: 22, leftY: 16, eyes: Eyes.half, lips: Lips.flat };
		return { lean: time < 0.8 ? -6 : 0, tilt: 14, gazeX: 9, gazeY: -4, leftX: -36, leftY: time < 0.7 ? 8 : -8, earLeft: -20, earRight: 20, eyes: Eyes.shut, lips: Lips.flat };
	}

	purr({ time }: Rival): Stance {
		const settled = min(1, time * 0.7);
		const hum = sin(time * 58) * 0.5;
		const eyes = time > 3.4 && time % 7 > 4 && time % 7 < 5 ? Eyes.wink : Eyes.shut;
		return { lean: -14 * settled, tilt: -17 * settled + sin(time * 1.4) * 2, gazeX: -2, gazeY: 1, shake: hum, earLeft: -8, earRight: 12, curl: 1.3, squash: sin(time * 2) * 0.025, eyes, lips: Lips.calm };
	}
}
//#endregion

//#region Grey figure
export class GreyFigure extends CatFigure {
	constructor(gCat: SVGGElement) {
		super(gCat, { shoulder: 21, hip: 38, tail: 50, thickness: 6.5, ball: 19 });
	}

	reveal({ time }: Rival): Stance {
		if (time < 1.1) return { neck: 22 + time * 28, tilt: 9, gazeY: -4, leftX: -26, leftY: -22 * time, eyes: Eyes.shut, lips: Lips.open, squash: -0.05 };
		return { eyes: Eyes.half, lips: Lips.flat, tilt: 4, ripple: max(0, 1.6 - time) * 4 };
	}

	peek({ time }: Rival): Stance {
		return { neck: 40 + time * 30, eyes: Eyes.open, lips: Lips.flat };
	}

	wind({ part, time }: Rival): Stance {
		const wobble = sin(time * 6) * 9 * part;
		if (part > 0.94) return { ...this.#heave(), ball: 1 };
		if (part < 0.3) return { neck: 50, leftX: -18, leftY: 10, rightX: 18, rightY: 10, ball: part * 2, eyes: Eyes.half, lips: Lips.flat };
		return { neck: part > 0.85 ? 48 : 60, lean: wobble, tilt: -wobble * 0.8, gazeY: -2, leftX: -27, leftY: -36, rightX: 27, rightY: -36, squash: 0.05 + part * 0.1, ball: min(1, part * 1.5), earLeft: -20, earRight: 20, eyes: part > 0.85 ? Eyes.mad : Eyes.half, lips: part > 0.6 ? Lips.frown : Lips.flat };
	}

	throw({ time }: Rival): Stance {
		if (time < 0.3) return this.#heave();
		return { ripple: max(0, 0.7 - time) * 9, eyes: Eyes.half, lips: Lips.tongue };
	}

	#heave(): Stance {
		return { neck: 48, lean: -12, tilt: -8, leftX: -16, leftY: 26, rightX: 4, rightY: 28, ripple: 5, eyes: Eyes.shut, lips: Lips.open };
	}

	capped({ time }: Rival): Stance {
		if (time < 0.9) return { hat: 1, eyes: Eyes.half, lips: Lips.flat };
		if (time < 1.2) return { hat: 1, gazeY: -5, eyes: Eyes.wide, lips: Lips.flat };
		return { hat: max(0, 1 - (time - 1.2) * 1.8), tilt: sin(time * 9) * 7, gazeY: -3, eyes: Eyes.glad, lips: Lips.tongue };
	}

	knocked({ time }: Rival): Stance {
		if (time < 0.5) return { neck: 60, ripple: 9 - time * 6, lean: 5, leftX: -28, leftY: 14, rightX: 28, rightY: 14, eyes: Eyes.wide, lips: Lips.flat, puff: 0.5 };
		return { neck: 58, ripple: max(0, 6 - time * 5), tilt: -5, gazeY: 7, leftX: -14, leftY: 26, rightX: 14, rightY: 26, eyes: Eyes.half, lips: Lips.flat };
	}

	laugh({ time }: Rival): Stance {
		return { tilt: sin(time * 4) * 4, squash: sin(time * 11) * 0.05, ripple: 4, leftX: -13, leftY: 26, rightX: 13, rightY: 26, eyes: Eyes.glad, lips: Lips.calm };
	}

	hope({ time }: Rival): Stance {
		return { tilt: 8, leftX: -36, leftY: -20 + sin(time * 5) * 7, rightX: 14, rightY: 18, eyes: Eyes.sad, lips: Lips.calm };
	}

	flat({ time }: Rival): Stance {
		if (time < 1.4) return { neck: 34, squash: 0.8, earLeft: -40, earRight: 40, leftX: -44, leftY: 26, rightX: 44, rightY: 26, doze: time > 0.6 ? 1 : 0, eyes: Eyes.shut, lips: Lips.calm };
		return { neck: 60, squash: -0.1, ripple: 8, eyes: Eyes.wide, lips: Lips.open };
	}

	cheer({ time }: Rival): Stance {
		const clap = abs(sin(time * 4.2));
		return { tilt: sin(time * 2.1) * 9, leftX: -4 - clap * 18, leftY: 4, rightX: 4 + clap * 18, rightY: 4, squash: (1 - clap) * 0.05, ripple: 2.5, eyes: Eyes.glad, lips: Lips.grin };
	}

	surrender({ part }: Rival): Stance {
		if (part < 0.5) return { neck: 56, tilt: 8, gazeY: -4, leftX: -8, leftY: -6, rightX: 32, rightY: -10, flag: 1, eyes: Eyes.shut, lips: Lips.open };
		return { neck: 40, tilt: 16, rightX: 30, rightY: 4, flag: 1, eyes: Eyes.half, lips: Lips.flat };
	}

	asleep({ time }: Rival): Stance {
		return { neck: 13, squash: 0.08 + sin(time * 1.8) * 0.05, leftX: -17, leftY: 8, rightX: 17, rightY: 8, tilt: 7, gazeY: 4, earLeft: -12, earRight: 12, flag: 1, planted: true, doze: 1, eyes: Eyes.shut, lips: Lips.calm };
	}

	puzzled({ time }: Rival): Stance {
		return { tilt: -11, gazeX: 5, rightX: 25, rightY: -24 + sin(time * 13) * 4, earRight: sin(time * 13) * 8, eyes: Eyes.half, lips: Lips.flat };
	}

	sit(rival: Rival): Stance {
		void rival;
		return { tilt: 3, eyes: Eyes.half, lips: Lips.calm };
	}

	purr({ time }: Rival): Stance {
		if (time < 0.5) return { neck: 26, squash: 0.2, eyes: Eyes.half, lips: Lips.calm };
		return { neck: 13, squash: 0.06 + sin(time * 1.8) * 0.06, tilt: 9, gazeY: 4, leftX: -14, leftY: 16, rightX: 16, rightY: 16, earLeft: -10, earRight: 10, doze: time > 1.6 ? 1 : 0, curl: 1.8, eyes: Eyes.shut, lips: Lips.calm };
	}
}
//#endregion

//#region Black figure
export class BlackFigure extends CatFigure {
	constructor(gCat: SVGGElement) {
		super(gCat, { shoulder: 10, hip: 20, tail: 82, thickness: 3.6, ball: 6.5 });
	}

	hidden(rival: Rival): Stance {
		void rival;
		return { neck: 9, earLeft: -58, earRight: 58, eyes: Eyes.half };
	}

	reveal({ time }: Rival): Stance {
		if (time < 0.8) return { neck: 37, gazeX: sin(time * 12) * 5, earLeft: -40, earRight: 40, eyes: Eyes.half, lips: Lips.flat };
		return { tilt: -7, eyes: time < 1.3 ? Eyes.wide : Eyes.half, lips: Lips.grin, leftX: -12, rightX: 12 };
	}

	peek({ time }: Rival): Stance {
		return { neck: 40, gazeX: sin(time * 14) * 6, earLeft: -34, earRight: 34, eyes: Eyes.half, lips: Lips.flat };
	}

	wind({ time, part }: Rival): Stance {
		if (part > 0.86) return { ...this.#flick(), ball: 1 };
		return { neck: 45, lean: 10 + sin(time * 34) * 5 * part, tilt: -9, gazeX: -5, leftX: -20, leftY: 12, rightX: 24, rightY: -10, ball: min(1, part * 4), earLeft: -42, earRight: 42, squash: 0.1, eyes: Eyes.mad, lips: Lips.grin };
	}

	throw({ time }: Rival): Stance {
		if (time < 0.16) return this.#flick();
		return { neck: 24, gazeX: -5, earLeft: -40, earRight: 40, eyes: Eyes.half, lips: Lips.grin };
	}

	#flick(): Stance {
		return { neck: 62, lean: -20, tilt: -10, gazeX: -4, leftX: 6, leftY: 22, rightX: -30, rightY: 10, earLeft: -30, earRight: 30, eyes: Eyes.mad, lips: Lips.open };
	}

	capped({ time }: Rival): Stance {
		if (time < 0.4) return { neck: 48, hat: 1, eyes: Eyes.wide, lips: Lips.flat };
		if (time < 1.25) return { neck: 56, hat: max(0, 1 - (time - 0.4) * 3), shake: sin(time * 48) * 24, leftX: -20, leftY: 18, rightX: 20, rightY: 18, puff: 0.8, eyes: Eyes.shut, lips: Lips.flat };
		return { neck: 50, puff: 1.2, earLeft: 10, earRight: -10, eyes: Eyes.mad, lips: Lips.frown };
	}

	knocked({ time }: Rival): Stance {
		const jump = min(1, time / 0.75);
		if (time < 0.75) return { neck: 58, squash: -0.18, leftX: -30, leftY: -8, rightX: 30, rightY: -8, earLeft: -54, earRight: 54, puff: 2.2, hop: 4 * jump * (1 - jump) * 58, eyes: Eyes.wide, lips: Lips.open };
		return { neck: 14, squash: 0.15, puff: 1.6, earLeft: -58, earRight: 58, eyes: Eyes.wide, lips: Lips.flat };
	}

	laugh({ time }: Rival): Stance {
		return { neck: 56, tilt: -8, gazeX: -3, leftX: -4, leftY: -2, rightX: 13, rightY: 16, hop: abs(sin(time * 20)) * 3, earLeft: -20, earRight: 20, eyes: Eyes.glad, lips: Lips.flat };
	}

	hope({ time }: Rival): Stance {
		return { neck: 53, tilt: -10, leftX: -26 + sin(time * 9) * 5, leftY: -12, rightX: 12, rightY: 14, earLeft: 8, earRight: -8, curl: 1.4, eyes: Eyes.sad, lips: Lips.calm };
	}

	cheer({ time }: Rival): Stance {
		const pace = time * 1.7;
		const leap = pace - trunc(pace);
		const side = trunc(pace) % 2 === 0 ? 1 : -1;
		return { slide: side * (leap * 2 - 1) * 24, lean: side * 9, tilt: side * -10, hop: 4 * leap * (1 - leap) * 26, leftX: -20, leftY: -16, rightX: 20, rightY: -16, squash: leap < 0.15 ? 0.2 : -0.08, puff: 0.5, eyes: Eyes.glad, lips: Lips.grin };
	}

	surrender({ part }: Rival): Stance {
		if (part < 0.7) return { neck: 12, earLeft: -56, earRight: 56, rightX: 12, rightY: -46, flag: 1, eyes: Eyes.shut };
		return { neck: 34, rightX: 18, rightY: -26, flag: 1, earLeft: -30, earRight: 30, eyes: Eyes.sad, lips: Lips.frown };
	}

	asleep({ time }: Rival): Stance {
		const flick = time % 3.4 < 0.5 ? 1 : 0;
		return { neck: 44, roll: 85, slide: -30, tilt: 8, leftX: -18, leftY: 20, rightX: 12, rightY: 28, flag: 1, planted: true, puff: flick * 0.4, curl: flick * 0.5, earLeft: -20, earRight: 20, eyes: flick === 1 ? Eyes.half : Eyes.shut, lips: Lips.flat };
	}

	puzzled({ time }: Rival): Stance {
		const side = sin(time * 2.6) > 0 ? -1 : 1;
		return { neck: 52, tilt: side * 18, gazeX: side * 6, earLeft: 10, earRight: -10, curl: 1.3, eyes: Eyes.wide, lips: Lips.flat };
	}

	sit(rival: Rival): Stance {
		void rival;
		return { neck: 42, gazeX: -5, earLeft: -26, earRight: 26, curl: 1.2, eyes: Eyes.half, lips: Lips.flat };
	}

	purr({ time }: Rival): Stance {
		const knead = sin(time * 5);
		if (time < 4) return { neck: 40, tilt: -6 + knead * 2, leftX: -9, leftY: 31 - max(0, knead) * 7, rightX: 9, rightY: 31 - max(0, -knead) * 7, curl: 1.6, eyes: Eyes.glad, lips: Lips.calm };
		return { neck: 36, tilt: -13, gazeX: -4, gazeY: -5, curl: 1.8, squash: sin(time * 2.1) * 0.02, eyes: time % 5 < 2 ? Eyes.shut : Eyes.open, lips: Lips.calm };
	}
}
//#endregion

//#region Litter
export class Litter {
	static figure(fur: Fur, gCat: SVGGElement): CatFigure {
		switch (fur) {
		case Fur.ginger: return new GingerFigure(gCat);
		case Fur.grey: return new GreyFigure(gCat);
		case Fur.black: return new BlackFigure(gCat);
		default: throw new TypeError(`Invalid '${fur}' fur`);
		}
	}
}
//#endregion
