"use strict";

import "adaptive-extender/core";
import { ColorFormats } from "adaptive-extender/core";
import { KeyOutcome, type Report } from "./report.js";
import { type ThemeDocument } from "./theme-document.js";
import { type Vocabulary } from "./vocabulary.js";

//#region Swatch
export enum Place {
	chats = "Chat list",
	messages = "Messages",
	calls = "Calls",
	media = "Photos and music",
	menus = "Menus",
	windows = "Windows",
	charts = "Charts and money",
	other = "Other",
}

export interface SwatchSide {
	theme: ThemeDocument;
	vocabulary: Vocabulary;
}

export class Swatch {
	static #patterns: ReadonlyMap<Place, RegExp> = new Map([
		[Place.charts, /^(statistic|wallet|premium|credits|payments|gift|currency|table)/],
		[Place.media, /^(mediaview|mediaPlayer|photo|player|video|youtube|inapp|song)/],
		[Place.calls, /^(call|groupCall|voip|returnToCall|members)/],
		[Place.messages, /^(msg|history|chat_|avatar_nameInMessage|bot|rank|reaction|poll|emoji|sticker|featured|context|code|media|location)/],
		[Place.chats, /^(dialogs|chats_|sideBar|filter|searched|topics|stories|avatar|tray|notification)/],
		[Place.menus, /^(menu|mainMenu|actionBar|tooltip|toast|undo)/],
		[Place.windows, /^(window|box|title|topBar|contacts|dialog|profile|settings|info|key_|switch|checkbox|radio|button|active|light|attention|input|slider|scroll|intro|login|groupcreate|picker|passport|shared|text|fill|divider|gray|layer|shadow)/],
	]);

	#key: string;
	#origin: string | null;
	#outcome: KeyOutcome;
	#before: string | null;
	#after: string | null;

	constructor(key: string, origin: string | null, outcome: KeyOutcome, before: string | null, after: string | null) {
		this.#key = key;
		this.#origin = origin;
		this.#outcome = outcome;
		this.#before = before;
		this.#after = after;
	}

	static #paint({ theme, vocabulary }: SwatchSide, key: string | null): string | null {
		if (key === null || !vocabulary.has(key)) return null;
		const color = vocabulary.resolve(theme.colors, key);
		if (color === null) return null;
		return color.toString({ format: ColorFormats.hex, deep: true });
	}

	static collect(report: Report, source: SwatchSide, result: SwatchSide): Swatch[] {
		const swatches: Swatch[] = [];
		for (const outcome of Object.values(KeyOutcome)) {
			for (const key of report.keysBy(outcome)) {
				const origin = report.origin(key);
				const before = Swatch.#paint(source, origin);
				let after: string | null = null;
				if (outcome !== KeyOutcome.dropped) after = Swatch.#paint(result, key);
				// A wallpaper color has no key in the other app: it moves inside the painted picture.
				if (outcome === KeyOutcome.copied && key === origin) after = before;
				swatches.push(new Swatch(key, origin, outcome, before, after));
			}
		}
		return swatches;
	}

	get key(): string { return this.#key; }
	get origin(): string | null { return this.#origin; }
	get outcome(): KeyOutcome { return this.#outcome; }
	get before(): string | null { return this.#before; }
	get after(): string | null { return this.#after; }

	get target(): string | null {
		return this.#after === null || this.#key === this.#origin ? null : this.#key;
	}

	get place(): Place {
		const key = this.#key;
		for (const [place, pattern] of Swatch.#patterns) {
			if (pattern.test(key)) return place;
		}
		return Place.other;
	}
}
//#endregion
