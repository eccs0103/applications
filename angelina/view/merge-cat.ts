"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { MergeBox } from "../models/merge-box.js";
import { Spring } from "../models/spring.js";

const { abs, cos, exp, hypot, max, min, PI, sin, trunc } = Math;
const random = Random.global;

//#region Merge cat
enum CatMood {
	calm = "calm",
	wow = "wow",
	glad = "glad",
	worried = "worried",
	guilty = "guilty",
}

enum CatAct {
	hold,
	fetch,
	clap,
	raid,
}

interface MergeCatEventMap {
	"grab": Event;
	"land": Event;
	"caught": Event;
	"leave": Event;
	"back": Event;
	"gulp": Event;
}

export class MergeCat extends EventTarget {
	static #size: number = 1.75;
	static #rest: number = -36;
	static #deep: number = 96;
	static #seat: number = 42;
	static #cues: readonly (readonly [number, string])[] = Object.freeze([[1.15, "land"], [2.2, "caught"], [3.2, "leave"], [4.1, "back"]] as const);
	static #droops: ReadonlyMap<CatMood, number> = new Map([[CatMood.worried, 24], [CatMood.guilty, 28], [CatMood.wow, -7]]);
	#gBehind: SVGGElement;
	#gLeap: SVGGElement;
	#gCat: SVGGElement;
	#gHead: SVGGElement;
	#gSnout: SVGGElement;
	#gTail: SVGGElement;
	#gHand: SVGGElement;
	#gRest: SVGGElement;
	#pathSleeve: SVGPathElement;
	#pathCuff: SVGPathElement;
	#ellipseCheeks: SVGEllipseElement;
	#ears: readonly SVGGElement[];
	#hugs: readonly SVGGElement[];
	#moods: ReadonlyMap<string, SVGGElement>;
	#looks: readonly SVGGElement[];
	#lids: readonly SVGGElement[];

	#act: CatAct = CatAct.hold;
	#clock: number = 0;
	#time: number = 0;
	#mood: CatMood = CatMood.calm;
	#feelings: (readonly [CatMood, number])[] = [];
	#wink: number = 3;
	#side: number = 1;
	#flank: Spring = new Spring(90, 14);
	#x: Spring = new Spring(130, 17);
	#y: Spring = new Spring(190, 17);
	#handX: Spring = new Spring(520, 38);
	#handY: Spring = new Spring(460, 34);
	#restX: Spring = new Spring(240, 22);
	#restY: Spring = new Spring(420, 26);
	#lift: Spring = new Spring(200, 24);
	#squash: Spring = new Spring(420, 12);
	#lean: Spring = new Spring(120, 9);
	#ear: Spring = new Spring(260, 9);
	#hug: Spring = new Spring(150, 13);
	#cheek: Spring = new Spring(320, 12);
	#lookX: number = 0;
	#lookY: number = 0;
	#start: number = 0;
	worry: number = 0;

	constructor(svgToybox: SVGSVGElement) {
		super();
		const gCat = svgToybox.getElement(SVGGElement, `[data-part="cat"]`);
		this.#gCat = gCat;
		this.#gBehind = svgToybox.getElement(SVGGElement, `[data-part="behind"]`);
		this.#gLeap = svgToybox.getElement(SVGGElement, `[data-part="leap"]`);
		this.#gHead = gCat.getElement(SVGGElement, `[data-part="head"]`);
		this.#gSnout = gCat.getElement(SVGGElement, `[data-part="snout"]`);
		this.#gTail = gCat.getElement(SVGGElement, `[data-part="tail"]`);
		this.#ellipseCheeks = gCat.getElement(SVGEllipseElement, `[data-part="cheeks"]`);
		this.#gHand = svgToybox.getElement(SVGGElement, `[data-part="hand"]`);
		this.#gRest = svgToybox.getElement(SVGGElement, `[data-part="rest"]`);
		this.#pathSleeve = svgToybox.getElement(SVGPathElement, `[data-part="sleeve"]`);
		this.#pathCuff = svgToybox.getElement(SVGPathElement, `[data-part="cuff"]`);
		this.#ears = Array.from(gCat.getElements(SVGGElement, `[data-part="ear"]`));
		this.#hugs = Array.from(gCat.getElements(SVGGElement, `[data-part="hug"]`));
		this.#looks = Array.from(gCat.getElements(SVGGElement, `[data-part="look"]`));
		this.#lids = Array.from(gCat.getElements(SVGGElement, `[data-part="blink"]`));
		this.#moods = new Map(Array.from(gCat.getElements(SVGGElement, `[data-mood]`), gMood => [gMood.dataset.mood ?? String.empty, gMood]));

		const middle = MergeBox.width / 2;
		const deep = MergeCat.#deep;
		for (const [spring, value] of [[this.#x, middle - 98], [this.#y, deep], [this.#handX, middle], [this.#handY, deep], [this.#restX, middle - 128], [this.#restY, deep], [this.#lift, 1]] as const) {
			spring.value = value;
			spring.target = value;
		}
	}

	addEventListener<K extends keyof MergeCatEventMap>(type: K, listener: (this: MergeCat, event: MergeCatEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	get handX(): number {
		return this.#handX.value;
	}

	get handY(): number {
		return this.#handY.value;
	}

	get x(): number {
		return this.#x.value;
	}

	get y(): number {
		return this.#y.value;
	}

	get layer(): SVGGElement {
		const gLeap = this.#gLeap;
		return this.#gCat.parentNode === gLeap ? gLeap : this.#gBehind;
	}

	get balances(): boolean {
		return this.#act === CatAct.clap;
	}

	get steady(): boolean {
		const handX = this.#handX;
		const handY = this.#handY;
		return this.#act === CatAct.hold && abs(handX.value - handX.target) < 3 && abs(handY.value - handY.target) < 10;
	}

	get raids(): boolean {
		return this.#act === CatAct.raid;
	}

	hold(): void {
		if (this.#act === CatAct.clap) this.#play(CatAct.hold);
	}

	fetch(): void {
		this.#play(CatAct.fetch);
		this.#ear.push(1.5);
	}

	clap(): void {
		if (this.#act !== CatAct.hold) return;
		this.#play(CatAct.clap);
		this.#feelings = [[CatMood.wow, 0.4], [CatMood.glad, 1.5]];
		this.#squash.push(-3.2);
		this.#ear.push(-5);
	}

	cheer(): void {
		this.#feelings = [[CatMood.wow, 1.1], [CatMood.glad, 2.6]];
		this.#squash.push(-3.6);
	}

	boop(): void {
		if (this.#act === CatAct.raid) return;
		this.#feelings = [[CatMood.glad, 0.9]];
		this.#squash.push(4.4);
		this.#ear.push(7);
	}

	raid(): void {
		this.#play(CatAct.raid);
		this.#start = this.#x.value;
		this.#feelings = [[CatMood.worried, 0.5], [CatMood.glad, 1.7], [CatMood.wow, 0.3], [CatMood.guilty, 4.2]];
	}

	slot(index: number): DOMPoint {
		const x = this.#x.value;
		const y = this.#y.value;
		if (index < 3) return new DOMPoint(x + (index - 1) * 30, y + 50 + abs(index - 1) * -8);
		const level = trunc(index / 3) - 1;
		return new DOMPoint(x + (index % 3 - 1) * (27 - level * 2) - this.#lean.value * level * 1.4, y - 58 - level * 23 + abs(index % 3 - 1) * 5);
	}

	#play(act: CatAct): void {
		this.#act = act;
		this.#clock = 0;
	}

	update(seconds: number, aim: DOMPoint, sight: DOMPoint): void {
		const before = this.#clock;
		const clock = before + seconds;
		this.#clock = clock;
		this.#time += seconds;
		switch (this.#act) {
		case CatAct.raid:
			this.#prowl(before, clock);
			break;
		case CatAct.fetch:
			this.#rummage(clock);
			break;
		case CatAct.clap:
			this.#applaud(clock);
			break;
		default:
			this.#offer(aim);
			break;
		}
		this.#settle(seconds, sight);
		this.#draw();
	}

	#turn(x: number): void {
		const middle = MergeBox.width / 2;
		const side = this.#side;
		if (side * (x - middle) > -24) return;
		this.#side = -side;
	}

	#stand(x: number): void {
		this.#turn(x);
		const side = this.#side;
		const place = (x - side * 98).clamp(44, MergeBox.width - 44);
		const spring = this.#x;
		spring.target = place;
		this.#y.target = MergeCat.#rest + sin(this.#time * 2.1) * 1.6 + this.worry * 8;
		this.#restX.target = (spring.value - side * 34).clamp(18, MergeBox.width - 18);
		this.#restY.target = -5;
	}

	#offer(aim: DOMPoint): void {
		this.#stand(aim.x);
		const nerves = this.worry > 0.2 ? sin(this.#time * 46) * this.worry * 1.8 : 0;
		this.#handX.target = aim.x + nerves;
		this.#handY.target = aim.y;
		this.#lift.target = 1;
	}

	#rummage(clock: number): void {
		const handY = this.#handY;
		const rest = MergeCat.#rest;
		const x = this.#x.value;
		this.#handX.target = x + this.#side * 46;
		if (clock < 0.09) handY.target = handY.value - 9;
		else handY.target = 44;
		this.#lift.target = 0.4;
		this.#y.target = rest + 9;
		if (clock < 0.27) return;
		handY.target = rest * 2;
		this.#play(CatAct.hold);
		this.dispatchEvent(new Event("grab"));
	}

	#applaud(clock: number): void {
		const x = this.#x.value;
		const y = this.#y;
		y.target = -52 - abs(sin(clock * 9)) * 7;
		const wide = clock < 0.42 ? 44 : 9 + 20 * abs(cos(clock * 13));
		const side = this.#side;
		this.#handX.target = x + side * wide;
		this.#restX.target = x - side * wide;
		this.#handY.target = -24;
		this.#restY.target = -24;
		this.#lift.target = 0;
		if (clock > 1.9) this.#play(CatAct.hold);
	}

	static #jump(part: number, from: DOMPoint, to: DOMPoint): DOMPoint {
		return new DOMPoint(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part - 4 * 165 * part * (1 - part));
	}

	#prowl(before: number, clock: number): void {
		const deep = MergeCat.#deep;
		const { width } = MergeBox;
		const middle = new DOMPoint(width / 2, MergeCat.#seat);
		const y = this.#y;
		this.#handY.target = deep;
		this.#restY.target = deep;
		this.#lift.target = 0;
		this.#hug.target = clock > 1.25 ? 1 : 0;
		if (clock < 0.5) y.target = clock < 0.12 ? MergeCat.#rest - 14 : deep + 20;
		else if (clock < 1.15) this.#fly((clock - 0.5) / 0.65, new DOMPoint(this.#start, deep), middle);
		else if (clock < 2.2) this.#hop((clock - 1.15) / 1.05, middle);
		else if (clock < 3.2) this.#freeze(middle, clock - 2.2);
		else if (clock < 3.85) this.#fly((clock - 3.2) / 0.65, middle, new DOMPoint(width - 70, deep + 40));
		else y.target = deep + 40;
		const front = clock > 0.78 && clock < 3.55;
		const gLayer = front ? this.#gLeap : this.#gBehind;
		const gCat = this.#gCat;
		if (gCat.parentNode !== gLayer) gLayer.prepend(gCat);
		for (const [time, name] of MergeCat.#cues) {
			if (before >= time || clock < time) continue;
			this.#cue(name);
			this.dispatchEvent(new Event(name));
		}
	}

	#fly(part: number, from: DOMPoint, to: DOMPoint): void {
		const { x, y } = MergeCat.#jump(part, from, to);
		const springX = this.#x;
		const springY = this.#y;
		this.#lean.target = (x - springX.value).clamp(-3, 3) * 3;
		springX.value = springX.target = x;
		springY.value = springY.target = y;
		this.#squash.target = -0.16 * abs(1 - 2 * part);
	}

	#hop(part: number, middle: DOMPoint): void {
		const x = middle.x + sin(part * 2 * PI) * 74;
		const springX = this.#x;
		const springY = this.#y;
		this.#lean.target = cos(part * 2 * PI) * 9;
		springX.value = springX.target = x;
		springY.value = springY.target = middle.y - abs(sin(part * 4 * PI)) * 26;
		this.#squash.target = 0;
	}

	#freeze(middle: DOMPoint, clock: number): void {
		this.#x.target = middle.x;
		this.#y.target = middle.y;
		this.#lean.target = 0;
		this.#squash.target = clock > 0.75 ? 0.2 : 0;
	}

	#cue(name: string): void {
		const squash = this.#squash;
		const ear = this.#ear;
		const cheek = this.#cheek;
		switch (name) {
		case "land":
			squash.push(5.5);
			ear.push(8);
			break;
		case "caught":
			squash.push(-3);
			ear.push(-9);
			break;
		case "back":
			this.#play(CatAct.hold);
			cheek.value = 1;
			cheek.target = 1;
			this.#lean.target = 0;
			squash.target = 0;
			this.#x.value = MergeBox.width - 70;
			break;
		}
	}

	#feel(seconds: number): CatMood {
		const feelings = this.#feelings;
		const first = feelings.at(0);
		if (first === undefined) {
			if (this.#cheek.target > 0) this.#gulp();
			return this.worry > 0.12 ? CatMood.worried : CatMood.calm;
		}
		const [mood, rest] = first;
		if (rest > seconds) {
			feelings[0] = [mood, rest - seconds];
			return mood;
		}
		feelings.shift();
		return mood;
	}

	#gulp(): void {
		const cheek = this.#cheek;
		cheek.target = 0;
		cheek.push(5);
		this.#squash.push(3);
		this.dispatchEvent(new Event("gulp"));
	}

	#settle(seconds: number, sight: DOMPoint): void {
		const flank = this.#flank;
		const ear = this.#ear;
		const lean = this.#lean;
		const x = this.#x;
		flank.target = -this.#side;
		const mood = this.#feel(seconds);
		if (mood !== this.#mood) {
			this.#mood = mood;
			for (const [name, gMood] of this.#moods) {
				if (name === mood) gMood.removeAttribute("display");
				else gMood.setAttribute("display", "none");
			}
		}
		ear.target = MergeCat.#droops.get(mood) ?? 0;
		if (this.#act !== CatAct.raid) lean.target = (sight.x - x.value).clamp(-120, 120) * 0.05;
		for (const spring of [x, this.#y, this.#handX, this.#handY, this.#restX, this.#restY, this.#lift, this.#squash, lean, ear, this.#hug, this.#cheek, flank]) spring.update(seconds);
		this.#gaze(seconds, sight);
	}

	#gaze(seconds: number, sight: DOMPoint): void {
		const mood = this.#mood;
		let x = sight.x - this.#x.value;
		let y = sight.y - this.#y.value;
		if (mood === CatMood.guilty) {
			x = sin(this.#time * 2.4) > 0.1 ? 60 : -60;
			y = -22;
		}
		const length = max(1, hypot(x, y));
		const reach = min(1, length / 40);
		const mix = 1 - exp(-13 * seconds);
		const lookX = this.#lookX + (x / length * reach - this.#lookX) * mix;
		const lookY = this.#lookY + (y / length * reach - this.#lookY) * mix;
		this.#lookX = lookX;
		this.#lookY = lookY;
		const eyes = `translate(${(lookX * 2.6).toFixed(2)} ${(lookY * 2.4).toFixed(2)})`;
		for (const gLook of this.#looks) gLook.setAttribute("transform", eyes);
		this.#gSnout.setAttribute("transform", `translate(${(lookX * 3).toFixed(2)} ${(lookY * 1.6).toFixed(2)})`);
		const wink = this.#wink - seconds;
		this.#wink = wink > 0 ? wink : random.number(2, 5);
		const height = wink > 0.2 || wink <= 0 ? 1 : max(0.08, abs(cos(wink / 0.2 * PI)));
		for (const gLid of this.#lids) gLid.setAttribute("transform", `scale(1 ${height.toFixed(2)})`);
	}

	#draw(): void {
		const x = this.#x.value;
		const y = this.#y.value;
		const squash = this.#squash.value.clamp(-0.25, 0.32);
		const size = MergeCat.#size;
		const time = this.#time;
		this.#gCat.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${size}) translate(0 50) scale(${(1 + squash * 0.7).toFixed(3)} ${(1 - squash).toFixed(3)}) translate(0 -50)`);
		this.#gHead.setAttribute("transform", `rotate(${this.#lean.value.toFixed(2)} 0 22)`);
		this.#gTail.setAttribute("transform", `scale(${this.#flank.value.toFixed(3)} 1) rotate(${(sin(time * 1.9) * 9 + sin(time * 0.7) * 5).toFixed(2)} 24 36)`);
		const ear = this.#ear.value;
		for (const gEar of this.#ears) {
			const side = Number(gEar.dataset.side);
			gEar.setAttribute("transform", `rotate(${(side * ear).toFixed(2)} ${side * 15} -14)`);
		}
		const hug = this.#hug.value;
		const raids = this.#act === CatAct.raid;
		for (const gHug of this.#hugs) {
			const side = Number(gHug.dataset.side);
			if (raids) gHug.removeAttribute("display");
			else gHug.setAttribute("display", "none");
			gHug.setAttribute("transform", `rotate(${(side * (hug * 128 + sin(time * 24) * 12 * (1 - hug))).toFixed(2)} ${side * 20} 20)`);
		}
		const cheek = this.#cheek.value;
		this.#ellipseCheeks.setAttribute("transform", `translate(0 8) scale(${(1 + cheek * 0.75).toFixed(3)} ${(1 + cheek * 0.35).toFixed(3)}) translate(0 -8)`);
		this.#reach();
	}

	#reach(): void {
		const pathSleeve = this.#pathSleeve;
		const pathCuff = this.#pathCuff;
		const gHand = this.#gHand;
		const away = this.#act === CatAct.raid && this.#clock > 0.3;
		for (const element of [pathSleeve, pathCuff, gHand]) {
			if (away) element.setAttribute("display", "none");
			else element.removeAttribute("display");
		}
		const x = this.#x.value;
		const y = this.#y.value;
		const side = this.#side;
		const handX = this.#handX.value;
		const handY = this.#handY.value;
		const restX = this.#restX.value;
		const restY = this.#restY.value;
		const lift = this.#lift.value;
		const root = x + side * 56;
		const tilt = (handX - root) * 0.1;
		pathSleeve.setAttribute("d", `M${root.toFixed(1)} ${(y + 66).toFixed(1)}C${(root + side * 4).toFixed(1)} ${(handY - 6 * lift).toFixed(1)} ${(handX - (handX - root) * 0.42 * lift).toFixed(1)} ${(handY - 34 * lift).toFixed(1)} ${handX.toFixed(1)} ${handY.toFixed(1)}`);
		gHand.setAttribute("transform", `translate(${handX.toFixed(2)} ${handY.toFixed(2)}) rotate(${(tilt.clamp(-20, 20) * lift).toFixed(1)})`);
		pathCuff.setAttribute("d", `M${(x - side * 50).toFixed(1)} ${(y + 66).toFixed(1)}L${restX.toFixed(1)} ${restY.toFixed(1)}`);
		const gRest = this.#gRest;
		if (restY > 14) return gRest.setAttribute("display", "none");
		gRest.removeAttribute("display");
		gRest.setAttribute("transform", `translate(${restX.toFixed(2)} ${restY.toFixed(2)})`);
	}
}
//#endregion
