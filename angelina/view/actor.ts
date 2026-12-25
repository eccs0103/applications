"use strict";

import "adaptive-extender/web";
import { Spring } from "../models/spring.js";
import { type Deed } from "../models/yard.js";
import { type Light } from "./light.js";
import { type Particles } from "./particles.js";
import { type Sound } from "./sound.js";

//#region Joint
export class Joint {
	#gJoint: SVGGElement;
	#turn: Spring;
	#size: Spring;

	constructor(gJoint: SVGGElement, stiffness: number, damping: number) {
		this.#gJoint = gJoint;
		this.#turn = new Spring(stiffness, damping);
		this.#size = new Spring(stiffness * 1.6, damping);
	}

	get angle(): number {
		return this.#turn.value;
	}

	turn(angle: number): void {
		this.#turn.target = angle;
	}

	swing(speed: number): void {
		this.#turn.push(speed);
	}

	swell(part: number): void {
		this.#size.target = part;
	}

	squash(speed: number): void {
		this.#size.push(-speed);
	}

	update(seconds: number): boolean {
		const turn = this.#turn;
		const size = this.#size;
		if (turn.still && size.still) return false;
		turn.update(seconds);
		size.update(seconds);
		const { value } = size;
		this.#gJoint.setAttribute("transform", `rotate(${turn.value.toFixed(2)}) scale(${(1 - value * 0.6).toFixed(3)} ${(1 + value).toFixed(3)})`);
		return true;
	}
}
//#endregion

//#region Actor
export class Stage {
	#particles: Particles;
	#sound: Sound;
	#light: Light;

	constructor(particles: Particles, sound: Sound, light: Light) {
		this.#particles = particles;
		this.#sound = sound;
		this.#light = light;
	}

	get particles(): Particles {
		return this.#particles;
	}

	get sound(): Sound {
		return this.#sound;
	}

	get light(): Light {
		return this.#light;
	}
}

export abstract class Actor {
	#gThing: SVGGElement;
	#stage: Stage;
	#joints: Joint[] = [];

	constructor(gThing: SVGGElement, stage: Stage) {
		if (new.target === Actor) throw new TypeError("Unable to create an instance of an abstract class");
		this.#gThing = gThing;
		this.#stage = stage;
	}

	get thing(): SVGGElement {
		return this.#gThing;
	}

	get stage(): Stage {
		return this.#stage;
	}

	get center(): DOMPoint {
		const gThing = this.#gThing;
		const { ownerSVGElement } = gThing;
		if (ownerSVGElement === null) throw new ReferenceError("The thing is not in the yard");
		const matrix = ownerSVGElement.getScreenCTM();
		if (matrix === null) throw new ReferenceError("The yard is not visible");
		const { x, y, width, height } = gThing.getBoundingClientRect();
		return new DOMPoint(x + width / 2, y + height / 2).matrixTransform(matrix.inverse());
	}

	part(selector: string): SVGGElement {
		return this.#gThing.getElement(SVGGElement, selector);
	}

	joint(selector: string, stiffness: number, damping: number): Joint {
		const joint = new Joint(this.part(selector), stiffness, damping);
		this.#joints.push(joint);
		return joint;
	}

	look(name: string): void {
		for (const element of this.#gThing.querySelectorAll("[data-look]")) element.classList.toggle("shown", element.getAttribute("data-look") === name);
	}

	show(selector: string, shown: boolean): void {
		this.part(selector).classList.toggle("shown", shown);
	}

	async play(element: Element, frames: Keyframe[], duration: number): Promise<void> {
		await element.animate(frames, { duration, easing: "ease-in-out" }).finished;
	}

	abstract act(deed: Deed, point: DOMPoint): Promise<void>;

	settle(): void { }

	admire(): void {
		void this.play(this.#gThing, [{ translate: "0 0" }, { translate: "0 -7px", easing: "ease-in" }, { translate: "0 0" }, { translate: "0 -4px", easing: "ease-in" }, { translate: "0 0" }], 620);
	}

	update(seconds: number): void {
		for (const joint of this.#joints) joint.update(seconds);
	}
}
//#endregion
