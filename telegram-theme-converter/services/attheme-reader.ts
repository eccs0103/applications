"use strict";

import "adaptive-extender/core";
import { Color } from "adaptive-extender/core";
import { Argb } from "./argb.js";
import { type Codec } from "./codec.js";

//#region Attheme reader
export interface AtthemeDocumentData {
	colors: Map<string, Color>;
	wallpaper: Uint8Array | null;
}

export class AtthemeReader {
	static #markerWallpaperStart: Uint8Array = Uint8Array.from("WPS\n", character => character.charCodeAt(0));
	static #markerWallpaperEnd: Uint8Array = Uint8Array.from("\nWPE\n", character => character.charCodeAt(0));
	static #keyWallpaperOffset: string = "wallpaperFileOffset";
	static #keyWallpaperLink: string = "WLS";
	static #namesOpaque: ReadonlySet<string> = new Set(["windowBackgroundWhite", "windowBackgroundGray", "actionBarDefault", "actionBarDefaultArchived"]);
	static #patternHex: RegExp = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;

	static get markerWallpaperStart(): Readonly<Uint8Array> { return AtthemeReader.#markerWallpaperStart; }
	static get markerWallpaperEnd(): Readonly<Uint8Array> { return AtthemeReader.#markerWallpaperEnd; }
	static get keyWallpaperOffset(): string { return AtthemeReader.#keyWallpaperOffset; }

	static #indexOfBytes(bytes: Readonly<Uint8Array>, marker: Readonly<Uint8Array>, from: number): number {
		outer: for (let index = from; index <= bytes.length - marker.length; index++) {
			for (let offset = 0; offset < marker.length; offset++) {
				if (bytes[index + offset] !== marker[offset]) continue outer;
			}
			return index;
		}
		return -1;
	}

	static #parseValue(raw: string): number {
		if (AtthemeReader.#patternHex.test(raw)) return Number.parseInt(raw.slice(1).padStart(8, "f"), 16);
		const value = Number.parseInt(raw, 10);
		if (Number.isNaN(value)) return 0;
		return value;
	}

	static #parseColors(text: string): Map<string, Color> {
		const colors = new Map<string, Color>();
		for (const line of text.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (trimmed.startsWith("//")) continue;

			const index = trimmed.indexOf("=");
			if (index === -1) continue;
			const name = trimmed.slice(0, index).trim();
			if (name === AtthemeReader.#keyWallpaperLink) continue;
			if (name === AtthemeReader.#keyWallpaperOffset) continue;

			let value = AtthemeReader.#parseValue(trimmed.slice(index + 1).trim());
			if (AtthemeReader.#namesOpaque.has(name)) value |= 0xff000000;
			colors.set(name, Argb.toColor(value));
		}
		return colors;
	}

	static read(bytes: Readonly<Uint8Array>, codec: Codec): AtthemeDocumentData {
		const markerWallpaperStart = AtthemeReader.#markerWallpaperStart;
		const wpsIndex = AtthemeReader.#indexOfBytes(bytes, markerWallpaperStart, 0);
		if (wpsIndex === -1) {
			const text = codec.decode(bytes);
			return { colors: AtthemeReader.#parseColors(text), wallpaper: null };
		}

		const text = codec.decode(bytes.subarray(0, wpsIndex));
		const start = wpsIndex + markerWallpaperStart.length;
		const wpeIndex = AtthemeReader.#indexOfBytes(bytes, AtthemeReader.#markerWallpaperEnd, start);
		const end = wpeIndex === -1 ? bytes.length : wpeIndex;
		const wallpaper = bytes.subarray(start, end);

		return { colors: AtthemeReader.#parseColors(text), wallpaper: new Uint8Array(wallpaper) };
	}
}
//#endregion
