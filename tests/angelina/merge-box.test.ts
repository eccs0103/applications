"use strict";

import "adaptive-extender/node";
import { Random } from "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { MergeBox } from "../../angelina/models/merge-box.js";

describe("MergeBox", () => {
	it("has eleven toys, each bigger than the one before, and all of them fit in the box", () => {
		expect(MergeBox.star).toBe(11);
		for (let tier = 2; tier <= MergeBox.star; tier++) expect(MergeBox.radius(tier)).toBeGreaterThan(MergeBox.radius(tier - 1));
		expect(MergeBox.radius(10) * 4).toBeLessThan(MergeBox.width);
		expect(() => MergeBox.radius(0)).toThrow(RangeError);
		expect(() => MergeBox.radius(12)).toThrow(RangeError);
	});

	it("keeps the paw between the walls", () => {
		expect(MergeBox.fit(-50, 5)).toBe(MergeBox.radius(5));
		expect(MergeBox.fit(900, 5)).toBe(MergeBox.width - MergeBox.radius(5));
		expect(MergeBox.fit(120, 5)).toBe(120);
	});

	it("gives a newcomer two equal toys first", () => {
		const box = new MergeBox(new Random(1), 0);
		expect([box.take(), box.take()]).toEqual([1, 1]);
	});

	it("shows the next toy before it gives it", () => {
		const box = new MergeBox(new Random(2), 3);
		for (let index = 0; index < 50; index++) {
			const { held, next } = box;
			expect(box.take()).toBe(held);
			expect(box.held).toBe(next);
		}
	});

	it("picks all of the five smallest toys and never the same one three times in a row", () => {
		for (const best of [0, 11]) {
			const box = new MergeBox(new Random(3), best);
			const tiers = Array.from({ length: 3000 }, unused => box.take());
			expect(new Set(tiers)).toEqual(new Set([1, 2, 3, 4, 5]));
			for (let index = 2; index < tiers.length; index++) expect(tiers[index] === tiers[index - 1] && tiers[index] === tiers[index - 2]).toBe(false);
		}
	});

	it("makes the next toy out of two equal ones, up to the star", () => {
		const box = new MergeBox(new Random(4), 0);
		expect(box.merge(1)).toBe(2);
		expect(box.merge(10)).toBe(11);
		expect(() => box.merge(11)).toThrow(RangeError);
	});

	it("remembers the biggest toy that was in the box", () => {
		const box = new MergeBox(new Random(5), 0);
		expect(box.best).toBe(0);
		box.take();
		expect(box.best).toBe(1);
		box.merge(6);
		expect(box.best).toBe(7);
		box.merge(1);
		expect(box.best).toBe(7);
	});

	it("counts merges that follow each other as one chain", () => {
		const box = new MergeBox(new Random(6), 0);
		for (let tier = 1; tier <= 3; tier++) {
			box.merge(tier);
			box.update(0.5, Infinity, 1);
		}
		expect(box.chain).toBe(3);
		box.update(2, Infinity, 1);
		box.merge(1);
		expect(box.chain).toBe(1);
		expect(box.longest).toBe(3);
	});

	it("calls the cat after three seconds above the line, and forgives a shorter visit", () => {
		const box = new MergeBox(new Random(7), 0);
		const top = MergeBox.line - 1;
		expect(box.update(2, top, 9)).toBe(false);
		expect(box.alarm).toBeCloseTo(2 / 3);
		expect(box.update(2, MergeBox.line, 9)).toBe(false);
		expect(box.alarm).toBe(0);
		expect(box.update(2.9, top, 9)).toBe(false);
		expect(box.update(0.2, top, 9)).toBe(true);
		expect(box.alarm).toBe(0);
	});

	it("calls the cat when the box is crowded", () => {
		const box = new MergeBox(new Random(8), 0);
		expect(box.update(4, Infinity, 44)).toBe(false);
		expect(box.update(4, Infinity, 45)).toBe(true);
	});

	it("lets the cat take the three smallest kinds, or the smallest there is", () => {
		expect(MergeBox.snack([1, 5, 7])).toBe(3);
		expect(MergeBox.snack([4, 6, 9])).toBe(4);
	});
});
