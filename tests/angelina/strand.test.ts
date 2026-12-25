"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Strand } from "../../angelina/models/strand.js";

describe("Strand", () => {
	const spots = [60, 120, 180, 240, 300];

	it("sags lowest in the middle of each span", () => {
		const strand = new Strand(spots, 360, 16);
		expect(strand.count).toBe(5);
		expect(strand.y(2)).toBe(16);
		expect(strand.y(0)).toBeCloseTo(strand.y(4), 6);
		expect(strand.y(0)).toBeLessThan(strand.y(1));
	});

	it("carries a hit along the wire and comes to rest", () => {
		const strand = new Strand(spots, 360, 16);
		strand.hit(60, 200);
		let far = 0;
		for (let index = 0; index < 60; index++) {
			strand.update(1 / 60);
			far = Math.max(far, Math.abs(strand.y(4) - 16 * 4 * (300 / 360) * (60 / 360)));
		}
		expect(far).toBeGreaterThan(0.2);
		expect(strand.calm).toBe(false);
		for (let index = 0; index < 600; index++) strand.update(1 / 60);
		expect(strand.calm).toBe(true);
		expect(strand.y(2)).toBeCloseTo(16, 1);
	});

	it("swings the bulbs away from the hit", () => {
		const strand = new Strand(spots, 360, 16);
		strand.hit(180, 200);
		strand.update(1 / 60);
		expect(strand.tilt(1)).toBeLessThan(0);
		expect(strand.tilt(3)).toBeGreaterThan(0);
	});
});
