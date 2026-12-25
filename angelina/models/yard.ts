"use strict";

import "adaptive-extender/core";
import { Find } from "./progress.js";

//#region Yard
export class Thing {
	#finds: readonly (Find | null)[];
	#rest: number | null;
	#stage: number = 0;

	constructor(finds: readonly (Find | null)[], rest: number | null) {
		this.#finds = finds;
		this.#rest = rest;
	}

	get stage(): number {
		return this.#stage;
	}

	get rest(): number | null {
		return this.#rest;
	}

	hit(): Find | null {
		const finds = this.#finds;
		const stage = (this.#stage + 1) % finds.length;
		this.#stage = stage;
		return finds[stage];
	}

	settle(): void {
		this.#stage = 0;
	}
}

export class Yard {
	#things: ReadonlyMap<string, Thing> = new Map([
		["sky", new Thing([null, null, null, null, null, Find.star], null)],
		["moon", new Thing([null, null, null, Find.moon], null)],
		["hill", new Thing([null, null, Find.rabbit], 6000)],
		["chimney", new Thing([null, null, Find.chimney], 9000)],
		["door", new Thing([null, null, Find.door], null)],
		["window", new Thing([null, Find.window], null)],
		["roof", new Thing([null, Find.roof], 12000)],
		["ground", new Thing([null, null, null, null, Find.mini], null)],
		["tree", new Thing([null, Find.tree, null, Find.lights], null)],
		["lamp", new Thing([null, Find.lamp], null)],
		["bird", new Thing([null, null, Find.bird], 7000)],
		["snowman", new Thing([null, Find.hat, null, Find.snowman], null)],
		["owl", new Thing([null, null, Find.owl], 7000)],
		["box", new Thing([null, null, null, Find.box], 20000)],
		["cat", new Thing([null, null, null, Find.cat], 4000)],
	]);

	thing(name: string): Thing {
		const thing = this.#things.get(name);
		if (thing === undefined) throw new ReferenceError(`Unknown thing '${name}' in the yard`);
		return thing;
	}
}
//#endregion
