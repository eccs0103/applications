"use strict";

import "adaptive-extender/core";
import { Color } from "adaptive-extender/core";
import { type Vocabulary } from "../models/vocabulary.js";
import { type Rule } from "../models/rule.js";

//#region Readability
interface Bubble {
	prefix: string;
	text: string;
	normal: string;
	selected: string;
}

export class Readability {
	static #leastCode: number = 2.5;
	static #leastText: number = 4;
	static #leastIcon: number = 1.5;
	static #shade: number = 63 / 255;
	static #blocks: ReadonlyMap<string, string> = new Map([
		["msgInMonoFg", "msgInBg"],
		["msgOutMonoFg", "msgOutBg"],
	]);
	static #menu: readonly string[] = ["groupCallMenuBg", "groupCallMenuBgOver", "groupCallMenuBgRipple"];
	static #icons: readonly string[] = ["menuIconFg", "menuIconFgOver", "menuSubmenuArrowFg"];
	static #suffix: string = "Selected";
	static #bubbles: readonly Bubble[] = [
		{ prefix: "chat_in", text: "historyTextInFg", normal: "msgInBg", selected: "msgInBgSelected" },
		{ prefix: "chat_out", text: "historyTextOutFg", normal: "msgOutBg", selected: "msgOutBgSelected" },
	];

	static #layer(color: Readonly<Color>, below: Readonly<Color>): Color {
		return Color.mix(below, new Color(color).pass(1), color.alpha);
	}

	static #hides(colors: ReadonlyMap<string, Color>, front: string, back: string, least: number): boolean {
		const text = colors.get(front);
		const surface = colors.get(back);
		if (text === undefined || surface === undefined) return false;
		const below = Readability.#layer(surface, Color.newBlack);
		return Color.contrast(Readability.#layer(text, below), below) < least;
	}

	// On a dark theme Desktop paints a code block as 75% black over the bubble, even a white one (ChatStyle::messageStyle), so dark text that suits the bubble vanishes in the block.
	static hiddenCode(colors: ReadonlyMap<string, Color>): string[] {
		const names: string[] = [];
		const window = colors.get("windowBg");
		if (window === undefined) return names;
		const base = Readability.#layer(window, Color.newBlack);
		if (Color.contrast(base, Color.newBlack) >= Color.contrast(base, Color.newWhite)) return names;
		for (const [name, bubble] of Readability.#blocks) {
			const text = colors.get(name);
			const back = colors.get(bubble);
			if (text === undefined || back === undefined) continue;
			const block = Color.mix(Color.newBlack, Readability.#layer(back, base), Readability.#shade);
			if (Color.contrast(Readability.#layer(text, block), block) < Readability.#leastCode) names.push(name);
		}
		return names;
	}

	// Desktop writes the photo viewer's menu in groupCallMembersFg, the white text of the dark call window, so a light menu hides it.
	static hiddenMenu(colors: ReadonlyMap<string, Color>): readonly string[] {
		return Readability.#hides(colors, "groupCallMembersFg", "groupCallMenuBg", Readability.#leastText) ? Readability.#menu : [];
	}

	// Desktop draws the back arrow, the close button and the switched-off toggles in menuIconFg on the window, Android draws its source only on the menu.
	static hiddenIcons(colors: ReadonlyMap<string, Color>): readonly string[] {
		return Readability.#hides(colors, "menuIconFg", "windowBg", Readability.#leastIcon) ? Readability.#icons : [];
	}

	static #resolve(colors: ReadonlyMap<string, Color>, vocabulary: Vocabulary, name: string): Color {
		return ReferenceError.suppress(vocabulary.resolve(colors, name), `No color for '${name}'`);
	}

	// Desktop recolors the text of a selected message, Android keeps it, so a selected bubble made for the other text color hides the letters. The time and the icons follow the bubble they are drawn on.
	static plainSelection(colors: ReadonlyMap<string, Color>, vocabulary: Vocabulary, rules: readonly Rule[]): Map<string, Color> {
		const plain = new Map<string, Color>();
		const resolve = Readability.#resolve.bind(Readability, colors, vocabulary);
		const base = Readability.#layer(resolve("windowBg"), Color.newBlack);
		for (const { prefix, text, normal, selected } of Readability.#bubbles) {
			const [before, after] = [selected, normal].map((name) => {
				const bubble = Readability.#layer(resolve(name), base);
				return Color.contrast(Readability.#layer(resolve(text), bubble), bubble);
			});
			if (before >= Readability.#leastText || after <= before) continue;
			for (const { target, source } of rules) {
				if (source === null || !target.startsWith(prefix) || !source.endsWith(Readability.#suffix)) continue;
				plain.set(source, resolve(source.slice(0, -Readability.#suffix.length)));
			}
		}
		return plain;
	}
}
//#endregion
