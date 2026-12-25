"use strict";

import "adaptive-extender/core";
import { Enum, Field, Model } from "adaptive-extender/core";

//#region Progress
export enum Find {
	first = "first",
	twirl = "twirl",
	window = "window",
	door = "door",
	roof = "roof",
	chimney = "chimney",
	lamp = "lamp",
	bird = "bird",
	owl = "owl",
	tree = "tree",
	lights = "lights",
	hat = "hat",
	snowman = "snowman",
	mini = "mini",
	rabbit = "rabbit",
	shell = "shell",
	bell = "bell",
	moon = "moon",
	star = "star",
	constellation = "constellation",
	dark = "dark",
	spotlight = "spotlight",
	cat = "cat",
	duel = "duel",
	truce = "truce",
	box = "box",
	merge = "merge",
	giant = "giant",
	wardrobe = "wardrobe",
	ending = "ending",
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
	summer = "summer",
	hoodie = "hoodie",
	gown = "gown",
}

export interface ProgressScheme {
	finds: Find[];
	outfit: Outfit;
	full_lips: boolean;
	toys: number;
	muted: boolean;
	wind: boolean;
	music: boolean;
	windowed: boolean;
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
		[Find.shell, Outfit.summer],
		[Find.truce, Outfit.hoodie],
		[Find.giant, Outfit.gown],
	]);

	@Field(Set.Of(Enum.Of(Find)), { name: "finds" })
	finds: Set<Find>;

	@Field(Enum.Of(Outfit), { name: "outfit" })
	outfit: Outfit;

	@Field(Boolean, { name: "full_lips" })
	fullLips: boolean;

	@Field(Number, { name: "toys" })
	toys: number;

	@Field(Boolean, { name: "muted" })
	muted: boolean;

	@Field(Boolean, { name: "wind" })
	wind: boolean;

	@Field(Boolean, { name: "music" })
	music: boolean;

	@Field(Boolean, { name: "windowed" })
	windowed: boolean;

	constructor() {
		super();
		this.finds = new Set();
		this.outfit = Outfit.winter;
		this.fullLips = true;
		this.toys = 0;
		this.muted = false;
		this.wind = true;
		this.music = true;
		this.windowed = false;
	}

	static gift(find: Find): Outfit | null {
		return Progress.#gifts.get(find) ?? null;
	}

	get wardrobe(): Outfit[] {
		const { finds } = this;
		const result: Outfit[] = [Outfit.winter];
		for (const [find, outfit] of Progress.#gifts) {
			if (finds.has(find)) result.push(outfit);
		}
		return result;
	}

	discover(find: Find): Find[] {
		const { finds } = this;
		if (finds.has(find)) return [];
		finds.add(find);
		const gift = Progress.gift(find);
		if (gift !== null) this.outfit = gift;
		const result: Find[] = [find];
		if (this.wardrobe.length === Object.values(Outfit).length) result.push(...this.discover(Find.wardrobe));
		if (finds.size === Object.values(Find).length - 1) result.push(...this.discover(Find.ending));
		return result;
	}

	dress(): void {
		const { wardrobe } = this;
		const index = wardrobe.indexOf(this.outfit);
		this.outfit = wardrobe[(index + 1) % wardrobe.length];
	}
}
//#endregion
