"use strict";

import "adaptive-extender/core";
import { Field, Model, Nullable } from "adaptive-extender/core";
import { Color } from "adaptive-extender/core";

//#region Palette entry
export class PaletteEntry extends Model {
	@Field(String, { name: "name" })
	name: string;

	@Field(Nullable.Of(String), { name: "light" })
	light: string | null = null;

	@Field(Nullable.Of(String), { name: "dark" })
	dark: string | null = null;

	@Field(Array.Of(String), { name: "fallbacks" })
	fallbacks: string[] = [];

	static #parse(value: string | null): Color | null {
		if (value === null) return null;
		return Color.parse(value, { deep: true });
	}

	lightColor(): Color | null {
		return PaletteEntry.#parse(this.light);
	}

	darkColor(): Color | null {
		return PaletteEntry.#parse(this.dark);
	}
}
//#endregion
