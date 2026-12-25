"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Find, Outfit, Progress } from "../../angelina/models/progress.js";

describe("Progress", () => {
	it("starts with one outfit, full lips and no finds", () => {
		const progress = new Progress();
		expect(progress.finds.size).toBe(0);
		expect(progress.fullLips).toBe(true);
		expect(progress.wardrobe).toEqual([Outfit.winter]);
		progress.dress();
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("puts a new gift on at once, and only the first time", () => {
		const progress = new Progress();
		expect(progress.discover(Find.owl)).toEqual([Find.owl]);
		expect(progress.outfit).toBe(Outfit.leather);
		progress.dress();
		expect(progress.outfit).toBe(Outfit.winter);
		expect(progress.discover(Find.owl)).toEqual([]);
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("keeps the outfit when a find has no gift", () => {
		const progress = new Progress();
		expect(progress.discover(Find.window)).toEqual([Find.window]);
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("adds the wardrobe and the ending by itself, in any order of finds", () => {
		for (const finds of [Object.values(Find), Object.values(Find).toReversed()]) {
			const progress = new Progress();
			const order: Find[] = [];
			for (const find of finds) {
				if (find === Find.wardrobe || find === Find.ending) continue;
				order.push(...progress.discover(find));
			}
			expect(order.length).toBe(Object.values(Find).length);
			expect(order.at(-1)).toBe(Find.ending);
			expect(progress.wardrobe.toSorted()).toEqual(Object.values(Outfit).toSorted());
		}
	});

	it("survives saving and loading", () => {
		const progress = new Progress();
		progress.discover(Find.moon);
		progress.fullLips = false;
		progress.toys = 4;
		progress.windowed = true;
		progress.wind = false;
		const loaded = Progress.import(JSON.parse(JSON.stringify(Progress.export(progress))), "progress");
		expect(loaded.finds).toEqual(new Set([Find.moon]));
		expect(loaded.outfit).toBe(Outfit.knit);
		expect(loaded.fullLips).toBe(false);
		expect(loaded.toys).toBe(4);
		expect(loaded.windowed).toBe(true);
		expect(loaded.wind).toBe(false);
		expect(loaded.music).toBe(true);
	});

	it("loads what version 1.3.0 saved", () => {
		const loaded = Progress.import({ finds: ["window", "owl"], outfit: "leather", face: "soft" }, "progress");
		expect(loaded.finds.size).toBe(2);
		expect(loaded.outfit).toBe(Outfit.leather);
		expect(loaded.fullLips).toBe(true);
		expect(loaded.windowed).toBe(false);
		expect(loaded.wind).toBe(true);
		expect(loaded.music).toBe(true);
	});
});
