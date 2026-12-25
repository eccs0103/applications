"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Outline } from "../../angelina/models/outline.js";

describe("Outline", () => {
	const still = (x: number, y: number): readonly [number, number] => [x, y];

	it("turns relative commands into absolute points", () => {
		expect(new Outline("M10 10h5v-5l-5 0z").bend(still)).toBe("M10.00 10.00 L15.00 10.00 L15.00 5.00 L10.00 5.00 Z");
	});

	it("mirrors the control point of a smooth curve", () => {
		expect(new Outline("M0 0Q10 10 20 0T40 0").bend(still)).toBe("M0.00 0.00 Q10.00 10.00 20.00 0.00 Q30.00 -10.00 40.00 0.00 ");
		expect(new Outline("M0 0C0 5 10 5 10 0S20 -5 20 0").bend(still)).toBe("M0.00 0.00 C0.00 5.00 10.00 5.00 10.00 0.00 C10.00 -5.00 20.00 -5.00 20.00 0.00 ");
	});

	it("starts a relative path again from the closed corner", () => {
		expect(new Outline("M10 10l5 0zm1 1l1 0").bend(still)).toBe("M10.00 10.00 L15.00 10.00 ZM11.00 11.00 L12.00 11.00 ");
	});

	it("moves every point through the bend", () => {
		expect(new Outline("M0 0L0 10").bend((x, y) => [x + y, y])).toBe("M0.00 0.00 L10.00 10.00 ");
	});

	it("refuses a command it does not know", () => {
		expect(() => new Outline("M0 0A5 5 0 0 1 10 10")).toThrow(SyntaxError);
	});
});
