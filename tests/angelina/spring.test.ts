"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Spring } from "../../angelina/models/spring.js";

describe("Spring", () => {
	it("comes to rest on its target", () => {
		const spring = new Spring(120, 9);
		spring.target = 10;
		for (let index = 0; index < 300; index++) spring.update(1 / 60);
		expect(spring.value).toBeCloseTo(10, 3);
	});

	it("swings past the target after a push, and stays finite after a long pause", () => {
		const spring = new Spring(120, 4);
		spring.push(100);
		spring.update(0.1);
		expect(spring.value).toBeGreaterThan(0);
		spring.update(5);
		expect(Math.abs(spring.value)).toBeLessThan(1);
	});
});
