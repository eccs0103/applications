"use strict";

import "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Snowfield } from "../../angelina/models/snowfield.js";

describe("Snowfield", () => {
	it("grows a snowman only from snow added to the same place", () => {
		const field = new Snowfield();
		for (let count = 1; count <= 6; count++) expect(field.add(100, 600).size).toBe(count);
		expect(field.piles.length).toBe(1);
		expect(field.piles[0].finished).toBe(true);
	});

	it("never joins snow from different places", () => {
		const field = new Snowfield();
		field.add(40, 600);
		field.add(150, 560);
		field.add(300, 620);
		expect(field.piles.map(pile => pile.size)).toEqual([1, 1, 1]);
	});

	it("reaches the taller parts of a grown pile", () => {
		const field = new Snowfield();
		for (let count = 0; count < 5; count++) field.add(100, 600);
		expect(field.add(104, 560).size).toBe(6);
	});

	it("tickles a finished snowman instead of growing it", () => {
		const field = new Snowfield();
		for (let count = 0; count < 6; count++) field.add(100, 600);
		expect(field.piles[0].tickled).toBe(false);
		expect(field.add(100, 600).size).toBe(6);
		expect(field.piles[0].tickled).toBe(true);
	});

	it("lets the smallest old pile go when there are too many", () => {
		const field = new Snowfield();
		for (let count = 0; count < 6; count++) field.add(20, 600);
		for (let index = 1; index <= 6; index++) field.add(20 + index * 50, 600);
		expect(field.piles.length).toBe(6);
		expect(field.piles[0].finished).toBe(true);
	});
});
