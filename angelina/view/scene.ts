"use strict";

import "adaptive-extender/web";
import { Find } from "../models/progress.js";
import { Yard } from "../models/yard.js";
import { type Girl } from "./girl.js";
import { Snowball } from "./snowball.js";

//#region Scene
export class FindEvent extends Event {
	#find: Find;

	constructor(find: Find) {
		super("find");
		this.#find = find;
	}

	get find(): Find {
		return this.#find;
	}
}

interface SceneEventMap {
	"find": FindEvent;
	"dress": Event;
}

export class Scene extends EventTarget {
	#svgYard: SVGSVGElement;
	#girl: Girl;
	#snowball: Snowball;
	#yard: Yard = new Yard();
	#timers: Map<string, number> = new Map();

	constructor(svgYard: SVGSVGElement, girl: Girl) {
		super();
		this.#svgYard = svgYard;
		this.#girl = girl;
		this.#snowball = new Snowball(svgYard.getElement(SVGGElement, "g#flights"));
		svgYard.addEventListener("pointerdown", event => this.#tap(event.target, event.clientX, event.clientY));
		svgYard.addEventListener("keydown", event => this.#press(event));
	}

	addEventListener<K extends keyof SceneEventMap>(type: K, listener: (this: Scene, event: SceneEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	#press(event: KeyboardEvent): void {
		if (event.key !== "Enter" && event.key !== " ") return;
		const { target } = event;
		if (!(target instanceof Element)) return;
		event.preventDefault();
		const { x, y, width, height } = target.getBoundingClientRect();
		const { innerWidth, innerHeight } = window;
		this.#tap(target, (x + width / 2).clamp(0, innerWidth), (y + height / 2).clamp(0, innerHeight));
	}

	#tap(target: EventTarget | null, x: number, y: number): void {
		if (!(target instanceof Element)) return;
		const svgYard = this.#svgYard;
		svgYard.classList.add("started");
		if (this.#girl.holds(target)) {
			this.dispatchEvent(new Event("dress"));
			return;
		}
		const matrix = svgYard.getScreenCTM();
		if (matrix === null) return;
		const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
		void this.#throw(target.closest("g.thing"), point);
	}

	async #throw(gThing: Element | null, point: DOMPoint): Promise<void> {
		const hand = this.#girl.toss(point);
		await this.#snowball.fly(hand, point);
		if (!(gThing instanceof SVGGElement)) return;
		this.#strike(gThing, point);
	}

	#strike(gThing: SVGGElement, point: DOMPoint): void {
		const thing = this.#yard.thing(gThing.id);
		const find = thing.hit();
		const { stage } = thing;
		const gMark = gThing.querySelector(`g[data-mark="${stage}"]`);
		if (gMark !== null) gMark.setAttribute("transform", `translate(${point.x} ${point.y})`);
		gThing.dataset.stage = String(stage);
		if (!gThing.classList.contains("still")) this.#shake(gThing);
		this.#schedule(gThing);
		if (find === null) return;
		this.dispatchEvent(new FindEvent(find));
		if (find === Find.cat) void this.#revenge(gThing);
	}

	#shake(gThing: SVGGElement): void {
		gThing.animate([{ rotate: "0deg" }, { rotate: "3deg" }, { rotate: "-3deg" }, { rotate: "1.5deg" }, { rotate: "0deg" }], { duration: 380, easing: "ease-out" });
	}

	#schedule(gThing: SVGGElement): void {
		const timers = this.#timers;
		const { id, dataset } = gThing;
		clearTimeout(timers.get(id));
		const thing = this.#yard.thing(id);
		const { rest } = thing;
		if (rest === null) return;
		timers.set(id, window.setTimeout(() => {
			thing.settle();
			dataset.stage = String(thing.stage);
		}, rest));
	}

	async #revenge(gThing: SVGGElement): Promise<void> {
		const { x, y, width, height } = gThing.getBBox();
		await Promise.asTimeout(500);
		const girl = this.#girl;
		await this.#snowball.fly(new DOMPoint(x + width * 0.1, y + height * 0.4), girl.center);
		await girl.cover();
	}
}
//#endregion
