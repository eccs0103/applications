"use strict";

import "adaptive-extender/node";
import { describe, expect, it } from "vitest";
import { MergeBox } from "../../angelina/models/merge-box.js";
import { Tactic, type Resting } from "../../angelina/models/tactic.js";

const { abs } = Math;

describe("Tactic", () => {
	const rest = (tier: number, x: number): Resting => ({ tier, x, y: MergeBox.height - MergeBox.radius(tier) });

	it("drops a toy on its twin", () => {
		const tactic = new Tactic([rest(4, 40), rest(2, 170), rest(5, 290)]);
		expect(abs(tactic.place(2) - 170)).toBeLessThan(MergeBox.radius(2));
	});

	it("takes the free floor when there is no twin", () => {
		const x = new Tactic([rest(6, 60), rest(7, 280)]).place(1);
		expect(x).toBeGreaterThan(60);
		expect(x).toBeLessThan(280);
	});

	it("never aims through a toy that covers the twin", () => {
		const twin = rest(1, 170);
		const cover = { tier: 8, x: 170, y: twin.y - MergeBox.radius(1) - MergeBox.radius(8) };
		expect(abs(new Tactic([twin, cover]).place(1) - 170)).toBeGreaterThan(MergeBox.radius(8));
	});

	it("keeps every toy inside the box", () => {
		for (let tier = 1; tier <= MergeBox.star; tier++) {
			const x = new Tactic([]).place(tier);
			expect(MergeBox.fit(x, tier)).toBe(x);
		}
	});
});
