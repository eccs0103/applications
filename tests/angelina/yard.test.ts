"use strict";

import "adaptive-extender/node";
import FileSystem from "node:fs/promises";
import { URI } from "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Find } from "../../angelina/models/progress.js";
import { Deed, Yard } from "../../angelina/models/yard.js";

describe("Yard", () => {
	const hits = (yard: Yard, name: string, count: number): Deed[] => Array.from({ length: count }, () => yard.hit(name).deed);

	it("answers every next hit with the next deed and starts again", () => {
		expect(hits(new Yard(), "rabbit", 4)).toEqual([Deed.duck, Deed.duck, Deed.bolt, Deed.duck]);
	});

	it("returns to the middle of a chain when its beginning can not happen twice", () => {
		expect(hits(new Yard(), "box", 5)).toEqual([Deed.brush, Deed.unwrap, Deed.open, Deed.open, Deed.open]);
	});

	it("settles back to the first deed", () => {
		const yard = new Yard();
		yard.hit("door");
		yard.chain("door").settle();
		expect(yard.hit("door").deed).toBe(Deed.knock);
	});

	it("rejects an unknown thing", () => {
		expect(() => new Yard().hit("dog")).toThrow(ReferenceError);
	});

	it("has four nights made of two lights", () => {
		const yard = new Yard();
		expect([yard.lamp, yard.moon, yard.dark, yard.spotlight]).toEqual([true, true, false, false]);
		hits(yard, "moon", 4);
		expect([yard.moon, yard.spotlight, yard.dark]).toEqual([false, true, false]);
		yard.hit("lamp");
		expect([yard.spotlight, yard.dark]).toEqual([false, true]);
		yard.hit("moon");
		yard.hit("lamp");
		expect([yard.lamp, yard.moon]).toEqual([true, true]);
	});

	it("shows the constellation only to a dark sky", () => {
		const yard = new Yard();
		expect(yard.hit("sky").deed).toBe(Deed.star);
		hits(yard, "moon", 4);
		yard.hit("lamp");
		expect(hits(yard, "sky", 9)).toEqual([...Array.from({ length: 7 }, () => Deed.trace), Deed.prowl, Deed.purr]);
	});

	it("knows every thing of the page, and the things give all the finds of the yard", async () => {
		const page = await FileSystem.readFile(new URI("../../angelina/index.html", new URI(import.meta.url)).toPath(), "utf8");
		const names = Array.from(page.matchAll(/<g id="(\w+)" class="thing/g), ([, name]) => name).filter(name => name !== "ground");
		const yard = new Yard();
		expect(names.toSorted()).toEqual(Array.from(yard.names).toSorted());
		const reached = new Set<Find>([Find.star]);
		const night = new Yard();
		hits(night, "moon", 4);
		night.hit("lamp");
		for (const name of names) {
			for (let count = 0; count < 9; count++) {
				const { find } = name === "sky" ? night.hit(name) : yard.hit(name);
				if (find !== null) reached.add(find);
			}
		}
		const elsewhere = [Find.first, Find.twirl, Find.mini, Find.dark, Find.spotlight, Find.duel, Find.truce, Find.merge, Find.giant, Find.wardrobe, Find.ending];
		expect([...reached, ...elsewhere].toSorted()).toEqual(Object.values(Find).toSorted());
	});
});
