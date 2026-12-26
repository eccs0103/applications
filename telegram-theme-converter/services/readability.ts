"use strict";

import "adaptive-extender/core";
import { type Color } from "adaptive-extender/core";
import { type Vocabulary } from "../models/vocabulary.js";
import { type Rule } from "../models/rule.js";

const { max, min } = Math;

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
	static #shade: number = 63 / 255;
	static #blocks: ReadonlyMap<string, string> = new Map([
		["msgInMonoFg", "msgInBg"],
		["msgOutMonoFg", "msgOutBg"],
	]);
	static #suffix: string = "Selected";
	static #bubbles: readonly Bubble[] = [
		{ prefix: "chat_in", text: "historyTextInFg", normal: "msgInBg", selected: "msgInBgSelected" },
		{ prefix: "chat_out", text: "historyTextOutFg", normal: "msgOutBg", selected: "msgOutBgSelected" },
	];

	static #layer(color: Readonly<Color>, below: readonly number[]): number[] {
		const { red, green, blue, alpha } = color;
		return [red, green, blue].map((channel, index) => channel * alpha + below[index] * (1 - alpha));
	}

	static #luminance(channels: readonly number[]): number {
		const [red, green, blue] = channels.map((channel) => {
			const value = channel / 255;
			return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	}

	static #contrast(channels: readonly number[], channels2: readonly number[]): number {
		const luminance = Readability.#luminance(channels);
		const luminance2 = Readability.#luminance(channels2);
		return (max(luminance, luminance2) + 0.05) / (min(luminance, luminance2) + 0.05);
	}

	// On a dark theme Desktop paints a code block as 75% black over the bubble, even a white one (ChatStyle::messageStyle), so dark text that suits the bubble vanishes in the block.
	static hiddenCode(colors: ReadonlyMap<string, Color>): string[] {
		const names: string[] = [];
		const window = colors.get("windowBg");
		if (window === undefined) return names;
		const base = Readability.#layer(window, [0, 0, 0]);
		if (Readability.#contrast(base, [0, 0, 0]) >= Readability.#contrast(base, [255, 255, 255])) return names;
		for (const [name, bubble] of Readability.#blocks) {
			const text = colors.get(name);
			const back = colors.get(bubble);
			if (text === undefined || back === undefined) continue;
			const block = Readability.#layer(back, base).map(channel => channel * Readability.#shade);
			if (Readability.#contrast(Readability.#layer(text, block), block) < Readability.#leastCode) names.push(name);
		}
		return names;
	}

	// Desktop recolors the text of a selected message, Android keeps it, so a selected bubble made for the other text color hides the letters. The time and the icons follow the bubble they are drawn on.
	static plainSelection(colors: ReadonlyMap<string, Color>, vocabulary: Vocabulary, rules: readonly Rule[]): Map<string, Color> {
		const plain = new Map<string, Color>();
		const resolve = (name: string) => ReferenceError.suppress(vocabulary.resolve(colors, name), `No color for '${name}'`);
		const base = Readability.#layer(resolve("windowBg"), [0, 0, 0]);
		for (const { prefix, text, normal, selected } of Readability.#bubbles) {
			const [before, after] = [selected, normal].map((name) => {
				const bubble = Readability.#layer(resolve(name), base);
				return Readability.#contrast(Readability.#layer(resolve(text), bubble), bubble);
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
