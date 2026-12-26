"use strict";

import "adaptive-extender/core";
import { type Color } from "adaptive-extender/core";

const { max, min } = Math;

//#region Code text
export class CodeText {
	static #least: number = 2.5;
	static #shade: number = 63 / 255;
	static #bubbles: ReadonlyMap<string, string> = new Map([
		["msgInMonoFg", "msgInBg"],
		["msgOutMonoFg", "msgOutBg"],
	]);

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
		const luminance = CodeText.#luminance(channels);
		const luminance2 = CodeText.#luminance(channels2);
		return (max(luminance, luminance2) + 0.05) / (min(luminance, luminance2) + 0.05);
	}

	// On a dark theme Desktop paints a code block as 75% black over the bubble, even a white one (ChatStyle::messageStyle), so dark text that suits the bubble vanishes in the block.
	static hidden(colors: ReadonlyMap<string, Color>): string[] {
		const names: string[] = [];
		const window = colors.get("windowBg");
		if (window === undefined) return names;
		const base = CodeText.#layer(window, [0, 0, 0]);
		if (CodeText.#contrast(base, [0, 0, 0]) >= CodeText.#contrast(base, [255, 255, 255])) return names;
		for (const [name, bubble] of CodeText.#bubbles) {
			const text = colors.get(name);
			const back = colors.get(bubble);
			if (text === undefined || back === undefined) continue;
			const block = CodeText.#layer(back, base).map(channel => channel * CodeText.#shade);
			if (CodeText.#contrast(CodeText.#layer(text, block), block) < CodeText.#least) names.push(name);
		}
		return names;
	}
}
//#endregion
