"use strict";

import "adaptive-extender/web";
import Matter from "matter-js";
import { MergeBox } from "../models/merge-box.js";
import { type Toy } from "./merge-toy.js";

const { Bodies, Composite, Engine, Events } = Matter;
const { abs, atan2, cos, PI, sin, SQRT2 } = Math;

//#region Merge world
export class MeetEvent extends Event {
	#first: Toy;
	#second: Toy;

	constructor(first: Toy, second: Toy) {
		super("meet");
		this.#first = first;
		this.#second = second;
	}

	get first(): Toy {
		return this.#first;
	}

	get second(): Toy {
		return this.#second;
	}
}

export class HitEvent extends Event {
	#toy: Toy;
	#speed: number;

	constructor(toy: Toy, speed: number) {
		super("hit");
		this.#toy = toy;
		this.#speed = speed;
	}

	get toy(): Toy {
		return this.#toy;
	}

	get speed(): number {
		return this.#speed;
	}
}

interface MergeWorldEventMap {
	"meet": MeetEvent;
	"hit": HitEvent;
}

export class MergeWorld extends EventTarget {
	static #step: number = 1 / 120;
	static #upright: number = 9e-6;
	#engine: Matter.Engine = Engine.create({ positionIterations: 8, velocityIterations: 6, gravity: { x: 0, y: 1.5, scale: 0.001 } });
	#toys: Map<number, Toy> = new Map();
	#crew: readonly Toy[] = [];
	#meets: (readonly [Toy, Toy])[] = [];
	#rest: number = 0;

	constructor() {
		super();
		const engine = this.#engine;
		Composite.add(engine.world, this.#walls());
		Events.on(engine, "collisionStart", event => this.#touch(event.pairs, true));
		Events.on(engine, "collisionActive", event => this.#touch(event.pairs, false));
	}

	addEventListener<K extends keyof MergeWorldEventMap>(type: K, listener: (this: MergeWorld, event: MergeWorldEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	#walls(): Matter.Body[] {
		const { width, height } = MergeBox;
		const options: Matter.IChamferableBodyDefinition = { isStatic: true, friction: 0.2, restitution: 0.05 };
		const result: Matter.Body[] = [
			Bodies.rectangle(width / 2, height + 48, width * 2, 100, options),
			Bodies.rectangle(-49, height / 2 - 300, 100, 1400, options),
			Bodies.rectangle(width + 49, height / 2 - 300, 100, 1400, options),
		];
		const bend = 54;
		const reach = bend + 20;
		for (let index = 0; index < 5; index++) {
			const angle = (index + 0.5) / 5 * PI / 2;
			const x = bend - cos(angle) * reach;
			const y = height - 2 - bend + sin(angle) * reach;
			result.push(Bodies.rectangle(x, y, 40, 24 * SQRT2, { ...options, angle: -angle }), Bodies.rectangle(width - x, y, 40, 24 * SQRT2, { ...options, angle }));
		}
		return result;
	}

	get toys(): readonly Toy[] {
		return this.#crew;
	}

	get count(): number {
		return this.#toys.size;
	}

	add(toy: Toy): void {
		const { body } = toy;
		const toys = this.#toys;
		toys.set(body.id, toy);
		this.#crew = Array.from(toys.values());
		Composite.add(this.#engine.world, body);
	}

	remove(toy: Toy): void {
		const { body } = toy;
		const toys = this.#toys;
		toys.delete(body.id);
		this.#crew = Array.from(toys.values());
		Composite.remove(this.#engine.world, body);
	}

	update(seconds: number): void {
		const step = MergeWorld.#step;
		const engine = this.#engine;
		let rest = this.#rest + seconds;
		while (rest >= step) {
			rest -= step;
			for (const { body } of this.#toys.values()) body.torque -= sin(body.angle) * body.inertia * MergeWorld.#upright;
			Engine.update(engine, step * 1000);
			this.#meet();
		}
		this.#rest = rest;
	}

	#touch(pairs: readonly Matter.Pair[], fresh: boolean): void {
		const toys = this.#toys;
		for (const { bodyA, bodyB, collision } of pairs) {
			const first = toys.get(bodyA.id);
			const second = toys.get(bodyB.id);
			if (first !== undefined && second !== undefined && first.tier === second.tier) this.#meets.push([first, second]);
			if (!fresh) continue;
			const { normal, supports: [point] } = collision;
			if (point === undefined) continue;
			const speed = abs((bodyA.velocity.x - bodyB.velocity.x) * normal.x + (bodyA.velocity.y - bodyB.velocity.y) * normal.y);
			if (speed < 0.9) continue;
			for (const toy of [first, second]) {
				if (toy === undefined) continue;
				toy.strike(atan2(point.y - toy.y, point.x - toy.x), speed);
				this.dispatchEvent(new HitEvent(toy, speed));
			}
		}
	}

	#meet(): void {
		const toys = this.#toys;
		for (const [first, second] of this.#meets.splice(0)) {
			if (!toys.has(first.body.id) || !toys.has(second.body.id)) continue;
			this.dispatchEvent(new MeetEvent(first, second));
		}
	}
}
//#endregion
