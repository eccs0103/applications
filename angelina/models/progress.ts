"use strict";

import "adaptive-extender/core";
import { Enum, Field, Model } from "adaptive-extender/core";

//#region Progress
export enum Find {
	moon = "moon",
	star = "star",
	rabbit = "rabbit",
	chimney = "chimney",
	door = "door",
	window = "window",
	roof = "roof",
	mini = "mini",
	tree = "tree",
	lights = "lights",
	lamp = "lamp",
	bird = "bird",
	hat = "hat",
	snowman = "snowman",
	owl = "owl",
	box = "box",
	cat = "cat",
	twirl = "twirl",
}

export enum Outfit {
	winter = "winter",
	jacket = "jacket",
	knit = "knit",
	beanie = "beanie",
	puffer = "puffer",
	coat = "coat",
	sweater = "sweater",
	leather = "leather",
}

export enum Face {
	soft = "soft",
	full = "full",
}

export interface ProgressScheme {
	finds: Find[];
	outfit: Outfit;
	face: Face;
}

export class Progress extends Model {
	static #gifts: ReadonlyMap<Find, Outfit> = new Map([
		[Find.bird, Outfit.jacket],
		[Find.moon, Outfit.knit],
		[Find.snowman, Outfit.beanie],
		[Find.box, Outfit.puffer],
		[Find.rabbit, Outfit.coat],
		[Find.lights, Outfit.sweater],
		[Find.owl, Outfit.leather],
	]);

	@Field(Set.Of(Enum.Of(Find)), { name: "finds" })
	finds: Set<Find>;

	@Field(Enum.Of(Outfit), { name: "outfit" })
	outfit: Outfit;

	@Field(Enum.Of(Face), { name: "face" })
	face: Face;

	constructor() {
		super();
		this.finds = new Set();
		this.outfit = Outfit.winter;
		this.face = Face.soft;
	}

	get wardrobe(): Outfit[] {
		const { finds } = this;
		const result: Outfit[] = [Outfit.winter];
		for (const [find, outfit] of Progress.#gifts) {
			if (finds.has(find)) result.push(outfit);
		}
		return result;
	}

	discover(find: Find): boolean {
		const { finds } = this;
		if (finds.has(find)) return false;
		finds.add(find);
		const gift = Progress.#gifts.get(find);
		if (gift !== undefined) this.outfit = gift;
		return true;
	}

	dress(): void {
		const { wardrobe } = this;
		const index = wardrobe.indexOf(this.outfit);
		this.outfit = wardrobe[(index + 1) % wardrobe.length];
	}
}
//#endregion
