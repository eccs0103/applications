"use strict";

import "adaptive-extender/core";
import { Color, ColorFormats } from "adaptive-extender/core";

//#region Palette reader
export class PaletteReader {
	static #patternComment: RegExp = /\/\*[^]*?\*\/|\/\/[^\n]*/g;
	static #patternDeclaration: RegExp = /(\w+)\s*:\s*(#?\w+)\s*;/g;
	static #patternHex: RegExp = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;

	static #resolveValue(value: string, resolved: ReadonlyMap<string, Color>): Color | null {
		if (PaletteReader.#patternHex.test(value)) return Color.parse(value, { format: ColorFormats.hex, deep: value.length > 7 });
		const color = resolved.get(value);
		if (color === undefined) return null;
		return new Color(color);
	}

	static read(text: string): Map<string, Color> {
		const pattern = PaletteReader.#patternDeclaration;
		const content = text.replace(PaletteReader.#patternComment, " ");
		const rest = content.replace(pattern, String.empty).trim();
		if (!String.isEmpty(rest)) throw new SyntaxError(`Invalid '${rest.split("\n")[0]}' palette syntax`);

		const resolved = new Map<string, Color>();
		for (const [, name, value] of content.matchAll(pattern)) {
			const color = PaletteReader.#resolveValue(value, resolved);
			if (color === null) continue;
			resolved.set(name, color);
		}
		return resolved;
	}
}
//#endregion
