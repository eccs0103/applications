"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import Matter from "matter-js";
import { MergeBox } from "../models/merge-box.js";
import { Spring } from "../models/spring.js";

const { Bodies, Body } = Matter;
const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt, toDegrees } = Math;
const random = Random.global;

//#region Toy parts
class Joint {
	#gJoint: SVGGElement;
	#swing: number;
	#pivot: string;
	#loose: boolean;
	#angle: number = 0;

	constructor(gJoint: SVGGElement) {
		const { swing, pivot, loose } = gJoint.dataset;
		this.#gJoint = gJoint;
		this.#swing = Number(swing);
		this.#pivot = pivot ?? "0 0";
		this.#loose = loose !== undefined;
	}

	turn(beat: number, sway: number): void {
		const angle = this.#swing * beat + (this.#loose ? sway : sway * 0.35);
		if (abs(angle - this.#angle) < 0.3) return;
		this.#angle = angle;
		this.#gJoint.setAttribute("transform", `rotate(${angle.toFixed(1)} ${this.#pivot})`);
	}
}

class Fleck {
	#circleFleck: SVGCircleElement;
	#x: number;
	#y: number;

	constructor(circleFleck: SVGCircleElement) {
		this.#circleFleck = circleFleck;
		this.#x = circleFleck.cx.baseVal.value;
		this.#y = circleFleck.cy.baseVal.value;
	}

	fall(clock: number): void {
		const x2 = this.#x;
		const y = this.#y;
		const x = x2 + sin(clock * 2 + y) * 2.4;
		const half = sqrt(max(0, 1480 - x * x));
		const length = half + 12;
		const place = (y + 5 + half + clock * 13).mod(length) - half;
		this.#circleFleck.setAttribute("transform", `translate(${(x - x2).toFixed(1)} ${(place - 5 - y).toFixed(1)})`);
	}

	rise(clock: number): void {
		const x2 = this.#x;
		const part = (clock * 0.42 + x2 * 0.031).mod(1);
		const circleFleck = this.#circleFleck;
		const x = sin(part * 5 + x2) * 4;
		const y = 12 - part * 26;
		circleFleck.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
		circleFleck.setAttribute("opacity", (0.7 * sin(part * PI)).toFixed(2));
	}
}

export enum ToyMood {
	calm = "calm",
	glad = "glad",
	scared = "scared",
}

class Face {
	#gFace: SVGGElement;
	#looks: readonly SVGGElement[];
	#lids: readonly SVGGElement[];

	constructor(gFace: SVGGElement) {
		this.#gFace = gFace;
		this.#looks = Array.from(gFace.getElements(SVGGElement, `[data-part="look"]`));
		this.#lids = Array.from(gFace.getElements(SVGGElement, `[data-part="blink"]`));
	}

	set shown(value: boolean) {
		const gFace = this.#gFace;
		if (value) gFace.removeAttribute("display");
		else gFace.setAttribute("display", "none");
	}

	look(x: number, y: number): void {
		for (const gLook of this.#looks) gLook.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
	}

	blink(height: number): void {
		for (const gLid of this.#lids) gLid.setAttribute("transform", `scale(1 ${height.toFixed(2)})`);
	}
}
//#endregion

//#region Toy
export class Toy {
	static #media: MediaQueryList = matchMedia("(prefers-reduced-motion: reduce)");
	static #burst: number = 1.9;
	#tier: number;
	#radius: number;
	#body: Matter.Body;
	#gToy: SVGGElement;
	#colors: readonly string[];
	#faces: ReadonlyMap<ToyMood, Face>;
	#joints: readonly Joint[];
	#snow: SVGGElement | null;
	#steam: SVGGElement | null;
	#glint: SVGGElement | null;
	#flecks: readonly Fleck[];
	#tilt: number;
	#breath: number;
	#flip: number;
	#pivot: string;
	#squash: Spring = new Spring(560, 15);
	#size: Spring = new Spring(380, 13);
	#sway: Spring = new Spring(110, 5);
	#axis: number = PI / 2;
	#mood: ToyMood = ToyMood.calm;
	#clock: number = random.number(0, 20);
	#period: number = random.number(5, 9);
	#wink: number = random.number(1, 5);
	#joy: number = 0;
	#speed: number = 0;
	#lookX: number = 0;
	#lookY: number = 0;
	#stir: number = 0;
	#share: number = 1;
	age: number = 0;

	constructor(symbolToy: SVGSymbolElement, gLayer: SVGGElement, tier: number) {
		const radius = MergeBox.radius(tier);
		this.#tier = tier;
		this.#radius = radius;
		this.#body = Bodies.circle(0, 0, radius, { restitution: 0.12, friction: 0.12, frictionStatic: 0.3, frictionAir: 0.009, slop: 0.04 }, 36);

		const gToy = document.createElementNS("http://www.w3.org/2000/svg", "g");
		for (const child of symbolToy.children) gToy.appendChild(child.cloneNode(true));
		gLayer.appendChild(gToy);
		this.#gToy = gToy;
		const { colors, tilt, breath, flip, pivot } = symbolToy.dataset;
		this.#colors = (colors ?? "#fff").split(" ");
		this.#tilt = Number(tilt ?? 0);
		this.#breath = Number(breath ?? 0);
		this.#flip = Number(flip ?? 0);
		this.#pivot = pivot ?? "0 45";
		this.#faces = new Map(Array.from(Object.values(ToyMood), mood => [mood, new Face(gToy.getElement(SVGGElement, `[data-mood="${mood}"]`))]));
		this.#joints = Array.from(gToy.getElements(SVGGElement, `[data-part="joint"]`), gJoint => new Joint(gJoint));
		this.#snow = gToy.querySelector<SVGGElement>(`[data-part="snow"]`);
		this.#steam = gToy.querySelector<SVGGElement>(`[data-part="steam"]`);
		this.#glint = gToy.querySelector<SVGGElement>(`[data-part="glint"]`);
		this.#flecks = Array.from(gToy.getElements(SVGCircleElement, `:is([data-part="snow"], [data-part="steam"]) circle`), circleFleck => new Fleck(circleFleck));

		const size = this.#size;
		size.value = 1;
		size.target = 1;
	}

	get tier(): number {
		return this.#tier;
	}

	get radius(): number {
		return this.#radius;
	}

	get body(): Matter.Body {
		return this.#body;
	}

	get colors(): readonly string[] {
		return this.#colors;
	}

	get x(): number {
		return this.#body.position.x;
	}

	get y(): number {
		return this.#body.position.y;
	}

	set mood(value: ToyMood) {
		const mood = this.#joy > 0 ? ToyMood.glad : value;
		if (this.#mood === mood) return;
		this.#mood = mood;
		for (const [name, face] of this.#faces) face.shown = name === mood;
	}

	place(x: number, y: number, angle: number): void {
		const body = this.#body;
		Body.setPosition(body, { x, y });
		Body.setAngle(body, angle);
	}

	push(x: number, y: number): void {
		const body = this.#body;
		const { x: x2, y: y2 } = Body.getVelocity(body);
		Body.setVelocity(body, { x: x2 + x, y: y2 + y });
	}

	host(gLayer: SVGGElement): void {
		const gToy = this.#gToy;
		if (gToy.parentNode !== gLayer) gLayer.appendChild(gToy);
	}

	remove(): void {
		this.#gToy.remove();
	}

	sprout(): void {
		const size = this.#size;
		this.#share = 0.55;
		Body.scale(this.#body, 0.55, 0.55);
		size.value = 0.5;
		size.push(6);
	}

	cheer(seconds: number): void {
		this.#joy = max(this.#joy, seconds);
	}

	strike(angle: number, speed: number): void {
		const squash = this.#squash;
		const force = min(speed, 16) * 0.42;
		if (force < abs(squash.value) * 9) return;
		this.#axis = angle;
		squash.push(force);
		this.#sway.push(cos(angle) * force * 40);
	}

	press(angle: number, amount: number): void {
		this.#axis = angle;
		this.#squash.value = amount;
	}

	update(seconds: number, sight: DOMPoint): void {
		const clock = this.#clock + seconds;
		this.#clock = clock;
		this.age += seconds;
		this.#joy = max(0, this.#joy - seconds);
		this.#grow(seconds);
		this.#stretch(seconds);
		this.#watch(seconds, sight);
		const still = Toy.#media.matches;
		const beat = still ? 0 : this.#play(clock) * sin(clock * 9);
		const sway = this.#sway.value;
		for (const joint of this.#joints) joint.turn(beat, sway);
		if (!still) this.#flourish();
		this.#draw(beat);
	}

	#play(clock: number): number {
		if (this.#joy > 0) return 1;
		const phase = clock % this.#period;
		const burst = Toy.#burst;
		return phase < burst ? sin(PI * phase / burst) : 0;
	}

	#grow(seconds: number): void {
		const share = this.#share;
		if (share >= 1) return;
		const next = min(1, share + seconds * 3.4);
		Body.scale(this.#body, next / share, next / share);
		this.#share = next;
	}

	#stretch(seconds: number): void {
		const { velocity: { x, y } } = this.#body;
		const speed = hypot(x, y);
		const squash = this.#squash;
		if (speed > 5 && abs(squash.value) < 0.05) this.#axis = atan2(y, x);
		squash.target = -((speed - 5) * 0.011).clamp(0, 0.13);
		squash.update(seconds);
		this.#size.update(seconds);
		const sway = this.#sway;
		sway.push((this.#speed - x) * 34);
		this.#speed = x;
		sway.update(seconds);
		sway.value = sway.value.clamp(-38, 38);
	}

	#watch(seconds: number, sight: DOMPoint): void {
		const face = this.#faces.get(this.#mood);
		if (face === undefined) return;
		const { position, angle } = this.#body;
		const x = sight.x - position.x;
		const y = sight.y - position.y;
		const reach = 3.4 * min(1, hypot(x, y) / 70);
		const turn = atan2(y, x) - angle;
		const mix = 1 - exp(-10 * seconds);
		const lookX = this.#lookX;
		const lookY = this.#lookY;
		const x2 = lookX + (cos(turn) * reach - lookX) * mix;
		const y2 = lookY + (sin(turn) * reach - lookY) * mix;
		this.#lookX = x2;
		this.#lookY = y2;
		face.look(x2, y2);
		const wink = this.#wink - seconds;
		this.#wink = wink;
		if (wink > 0.2) return;
		if (wink > 0) return face.blink(max(0.1, abs(cos(wink / 0.2 * PI))));
		this.#wink = random.number(2, 6);
		face.blink(1);
	}

	#flourish(): void {
		const flecks = this.#flecks;
		const angle = toDegrees(this.#body.angle);
		const clock = this.#clock;
		const gSnow = this.#snow;
		const gSteam = this.#steam;
		const gGlint = this.#glint;
		if (gSnow !== null) {
			this.#stir += abs(this.#squash.value) * 0.12;
			gSnow.setAttribute("transform", `rotate(${(-angle).toFixed(1)} 0 -5)`);
			for (const fleck of flecks) fleck.fall(clock * 0.6 + this.#stir);
		}
		if (gSteam !== null) {
			gSteam.setAttribute("transform", `rotate(${(-angle).toFixed(1)} -4 -28)`);
			for (const fleck of flecks) fleck.rise(clock);
		}
		if (gGlint === null) return;
		const size = 0.55 + 0.45 * sin(clock * 2.6);
		gGlint.setAttribute("transform", `translate(-25 -23) rotate(${(clock * 40 % 360).toFixed(0)}) scale(${size.toFixed(2)}) translate(25 23)`);
	}

	#draw(beat: number): void {
		const { position: { x, y }, angle } = this.#body;
		const radius = this.#radius;
		const size = max(0.1, this.#size.value);
		const squash = this.#squash.value.clamp(-0.2, 0.3);
		const axis = toDegrees(this.#axis);
		const shake = this.#mood === ToyMood.scared && !Toy.#media.matches ? sin(this.#clock * 58) * 0.7 : 0;
		const shift = max(0, squash) * radius * size;
		const unit = radius * size / 50;
		const swell = 1 + this.#breath * beat;
		const flat = 1 - this.#flip * beat * beat;
		this.#gToy.setAttribute("transform", `translate(${(x + shake).toFixed(2)} ${y.toFixed(2)}) rotate(${axis.toFixed(1)}) translate(${shift.toFixed(2)} 0) scale(${(1 - squash).toFixed(3)} ${(1 + squash * 0.8).toFixed(3)}) rotate(${(toDegrees(angle) - axis).toFixed(1)}) scale(${(unit * flat * swell).toFixed(4)} ${(unit * swell).toFixed(4)}) rotate(${(this.#tilt * beat).toFixed(1)} ${this.#pivot})`);
	}
}
//#endregion
