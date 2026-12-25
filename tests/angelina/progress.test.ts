"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Face, Find, Outfit, Progress } from "../../angelina/models/progress.js";

describe("Progress", () => {
	it("starts with one outfit and no finds", () => {
		const progress = new Progress();
		expect(progress.finds.size).toBe(0);
		expect(progress.wardrobe).toEqual([Outfit.winter]);
		progress.dress();
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("puts a new gift on at once, and only the first time", () => {
		const progress = new Progress();
		expect(progress.discover(Find.owl)).toBe(true);
		expect(progress.outfit).toBe(Outfit.leather);
		progress.dress();
		expect(progress.outfit).toBe(Outfit.winter);
		expect(progress.discover(Find.owl)).toBe(false);
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("keeps the outfit when a find has no gift", () => {
		const progress = new Progress();
		expect(progress.discover(Find.window)).toBe(true);
		expect(progress.outfit).toBe(Outfit.winter);
	});

	it("owns every outfit after every find", () => {
		const progress = new Progress();
		for (const find of Object.values(Find)) progress.discover(find);
		expect(progress.wardrobe.toSorted()).toEqual(Object.values(Outfit).toSorted());
	});

	it("survives saving and loading", () => {
		const progress = new Progress();
		progress.discover(Find.moon);
		progress.face = Face.full;
		const loaded = Progress.import(JSON.parse(JSON.stringify(Progress.export(progress))), "progress");
		expect(loaded.finds).toEqual(new Set([Find.moon]));
		expect(loaded.outfit).toBe(Outfit.knit);
		expect(loaded.face).toBe(Face.full);
	});
});
