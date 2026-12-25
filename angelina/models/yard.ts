"use strict";

import "adaptive-extender/core";
import { Find } from "./progress.js";

//#region Step
export enum Deed {
	star = "star",
	comet = "comet",
	trace = "trace",
	prowl = "prowl",
	purr = "purr",
	peek = "peek",
	grumble = "grumble",
	shades = "shades",
	hide = "hide",
	rise = "rise",
	roll = "roll",
	duck = "duck",
	bolt = "bolt",
	toll = "toll",
	plug = "plug",
	cough = "cough",
	knock = "knock",
	stir = "stir",
	answer = "answer",
	wake = "wake",
	smear = "smear",
	sleep = "sleep",
	slide = "slide",
	clatter = "clatter",
	shed = "shed",
	flicker = "flicker",
	glow = "glow",
	dance = "dance",
	stare = "stare",
	turn = "turn",
	glide = "glide",
	dim = "dim",
	shine = "shine",
	puff = "puff",
	scold = "scold",
	flee = "flee",
	doff = "doff",
	flinch = "flinch",
	sneeze = "sneeze",
	behead = "behead",
	jiggle = "jiggle",
	giggle = "giggle",
	swell = "swell",
	dig = "dig",
	glint = "glint",
	surge = "surge",
	ripple = "ripple",
	brush = "brush",
	unwrap = "unwrap",
	open = "open",
	startle = "startle",
	glare = "glare",
	revenge = "revenge",
	duel = "duel",
}

export class Step {
	#deed: Deed;
	#find: Find | null;

	constructor(deed: Deed);
	constructor(deed: Deed, find: Find);
	constructor(deed: Deed, find: Find | null = null) {
		this.#deed = deed;
		this.#find = find;
	}

	get deed(): Deed {
		return this.#deed;
	}

	get find(): Find | null {
		return this.#find;
	}
}
//#endregion

//#region Chain
export class Chain {
	#steps: readonly Step[];
	#back: number;
	#rest: number | null;
	#index: number = 0;

	constructor(steps: readonly Step[], back: number, rest: number | null) {
		this.#steps = steps;
		this.#back = back;
		this.#rest = rest;
	}

	get rest(): number | null {
		return this.#rest;
	}

	hit(): Step {
		const steps = this.#steps;
		const index = this.#index;
		this.#index = index + 1 < steps.length ? index + 1 : this.#back;
		return steps[index];
	}

	settle(): void {
		this.#index = 0;
	}
}
//#endregion

//#region Yard
export class Yard {
	#lamp: boolean = true;
	#moon: boolean = true;
	#cosmos: Chain = new Chain([...Array.from({ length: 7 }, () => new Step(Deed.trace)), new Step(Deed.prowl, Find.constellation), new Step(Deed.purr)], 8, null);
	#chains: ReadonlyMap<string, Chain> = new Map([
		["sky", new Chain([new Step(Deed.star), new Step(Deed.star), new Step(Deed.star), new Step(Deed.star), new Step(Deed.comet, Find.star)], 0, null)],
		["moon", new Chain([new Step(Deed.peek), new Step(Deed.grumble), new Step(Deed.shades, Find.moon), new Step(Deed.hide), new Step(Deed.rise)], 0, null)],
		["hill", new Chain([new Step(Deed.roll)], 0, null)],
		["rabbit", new Chain([new Step(Deed.duck), new Step(Deed.duck), new Step(Deed.bolt, Find.rabbit)], 0, null)],
		["chapel", new Chain([new Step(Deed.toll, Find.bell)], 0, null)],
		["chimney", new Chain([new Step(Deed.plug), new Step(Deed.cough, Find.chimney)], 0, null)],
		["door", new Chain([new Step(Deed.knock), new Step(Deed.stir), new Step(Deed.answer, Find.door)], 0, 12000)],
		["window", new Chain([new Step(Deed.wake, Find.window), new Step(Deed.smear), new Step(Deed.sleep)], 0, null)],
		["roof", new Chain([new Step(Deed.slide, Find.roof), new Step(Deed.clatter)], 1, 14000)],
		["tree", new Chain([new Step(Deed.shed, Find.tree), new Step(Deed.flicker), new Step(Deed.glow, Find.lights), new Step(Deed.dance)], 3, null)],
		["owl", new Chain([new Step(Deed.stare), new Step(Deed.turn), new Step(Deed.glide, Find.owl)], 0, null)],
		["lamp", new Chain([new Step(Deed.dim, Find.lamp), new Step(Deed.shine)], 0, null)],
		["bird", new Chain([new Step(Deed.puff), new Step(Deed.scold), new Step(Deed.flee, Find.bird)], 0, null)],
		["hat", new Chain([new Step(Deed.doff, Find.hat)], 0, null)],
		["head", new Chain([new Step(Deed.flinch), new Step(Deed.sneeze), new Step(Deed.behead, Find.snowman)], 0, null)],
		["belly", new Chain([new Step(Deed.jiggle), new Step(Deed.giggle), new Step(Deed.swell)], 0, null)],
		["shell", new Chain([new Step(Deed.dig), new Step(Deed.glint), new Step(Deed.surge, Find.shell), new Step(Deed.ripple)], 3, null)],
		["box", new Chain([new Step(Deed.brush), new Step(Deed.unwrap), new Step(Deed.open, Find.box)], 2, null)],
		["cat", new Chain([new Step(Deed.startle), new Step(Deed.glare), new Step(Deed.revenge, Find.cat), new Step(Deed.duel)], 0, null)],
	]);

	get lamp(): boolean {
		return this.#lamp;
	}

	get moon(): boolean {
		return this.#moon;
	}

	get dark(): boolean {
		return !this.#lamp && !this.#moon;
	}

	get spotlight(): boolean {
		return this.#lamp && !this.#moon;
	}

	get names(): Iterable<string> {
		return this.#chains.keys();
	}

	chain(name: string): Chain {
		if (name === "sky" && this.dark) return this.#cosmos;
		const chain = this.#chains.get(name);
		if (chain === undefined) throw new ReferenceError(`Unknown thing '${name}' in the yard`);
		return chain;
	}

	hit(name: string): Step {
		const step = this.chain(name).hit();
		switch (step.deed) {
		case Deed.dim: this.#lamp = false; break;
		case Deed.shine: this.#lamp = true; break;
		case Deed.hide: this.#moon = false; break;
		case Deed.rise: this.#moon = true; break;
		}
		return step;
	}
}
//#endregion
