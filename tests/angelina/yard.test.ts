"use strict";

import "adaptive-extender/node";
import FileSystem from "node:fs/promises";
import { URI } from "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Find } from "../../angelina/models/progress.js";
import { Yard } from "../../angelina/models/yard.js";

describe("Yard", () => {
	it("gives the find on its stage and starts again after the last one", () => {
		const moon = new Yard().thing("moon");
		expect([moon.hit(), moon.hit(), moon.hit()]).toEqual([null, null, Find.moon]);
		expect(moon.hit()).toBe(null);
		expect(moon.stage).toBe(0);
	});

	it("settles back to the first stage", () => {
		const cat = new Yard().thing("cat");
		cat.hit();
		cat.settle();
		expect(cat.stage).toBe(0);
	});

	it("rejects an unknown thing", () => {
		expect(() => new Yard().thing("dog")).toThrow(ReferenceError);
	});

	it("knows every thing of the page, and every find has a bulb and a way to get it", async () => {
		const page = await FileSystem.readFile(new URI("../../angelina/index.html", new URI(import.meta.url)).toPath(), "utf8");
		const yard = new Yard();
		const reached = new Set<Find>([Find.twirl]);
		for (const [, name] of page.matchAll(/<g id="(\w+)" class="thing/g)) {
			const thing = yard.thing(name);
			do {
				const find = thing.hit();
				if (find !== null) reached.add(find);
			} while (thing.stage !== 0);
		}
		const bulbs = Array.from(page.matchAll(/data-find="(\w+)"/g), ([, find]) => find);
		expect(Array.from(reached).toSorted()).toEqual(Object.values(Find).toSorted());
		expect(bulbs.toSorted()).toEqual(Object.values(Find).toSorted());
	});
});
