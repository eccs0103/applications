"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";
import { Find, type Progress } from "../models/progress.js";
import { type Yard } from "../models/yard.js";
import { Bit, type Particles } from "./particles.js";

const random = Random.global;

//#region Guide
export class Guide {
	static #places: ReadonlyMap<Find, string> = new Map([
		[Find.twirl, "girl"],
		[Find.window, "window"],
		[Find.door, "door"],
		[Find.roof, "roof"],
		[Find.chimney, "chimney"],
		[Find.lamp, "lamp"],
		[Find.bird, "bird"],
		[Find.tree, "tree"],
		[Find.lights, "tree"],
		[Find.hat, "hat"],
		[Find.snowman, "head"],
		[Find.rabbit, "rabbit"],
		[Find.shell, "shell"],
		[Find.bell, "chapel"],
		[Find.moon, "moon"],
		[Find.cat, "cat"],
		[Find.duel, "cat"],
		[Find.truce, "cat"],
		[Find.box, "box"],
		[Find.merge, "box"],
		[Find.giant, "box"],
	]);
	#gHint: SVGGElement;
	#quiet: number = 0;

	constructor(gHint: SVGGElement) {
		this.#gHint = gHint;
	}

	point({ x, y }: DOMPoint): void {
		const gHint = this.#gHint;
		gHint.setAttribute("transform", `translate(${x} ${y}) scale(1.5)`);
		gHint.classList.add("shown");
	}

	rest(): void {
		this.#quiet = 0;
		this.#gHint.classList.remove("shown");
	}

	#target({ finds }: Progress, yard: Yard): string | null {
		const targets = new Set<string>();
		for (const [find, name] of Guide.#places) {
			if (!finds.has(find)) targets.add(name);
		}
		if (!finds.has(Find.owl)) targets.add(yard.lamp ? "lamp" : "owl");
		if (!finds.has(Find.dark) || !finds.has(Find.constellation)) targets.add(yard.moon ? "moon" : yard.lamp ? "lamp" : "beast");
		if (targets.size === 0) return null;
		return random.item(Array.from(targets));
	}

	update(seconds: number, progress: Progress, yard: Yard): string | null {
		this.#quiet += seconds;
		if (this.#quiet < 8) return null;
		this.#quiet = 3;
		return this.#target(progress, yard);
	}

	glint(particles: Particles, { x, y }: DOMPoint): void {
		for (let index = 0; index < 3; index++) particles.float(new DOMPoint(x + random.number(-14, 14), y + random.number(-10, 10)), Bit.star, new DOMPoint(0, -22));
	}
}
//#endregion
