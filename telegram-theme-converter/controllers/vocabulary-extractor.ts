"use strict";

import "adaptive-extender/node";
import { Color, ColorFormats, URI } from "adaptive-extender/node";
import AsyncFileSystem from "node:fs/promises";
import { AtthemeReader } from "../services/attheme-reader.js";
import { DesktopTheme } from "../models/desktop-theme.js";
import { Argb } from "../services/argb.js";
import { ServerCodec } from "../services/server-codec.js";
import { Vocabulary } from "../models/vocabulary.js";
import { PaletteEntry } from "../models/palette-entry.js";

//#region HTTP fetcher
class HttpFetcher {
	static async text(url: string): Promise<string> {
		const response = await fetch(url);
		if (!response.ok) throw new Error(`${response.status}: ${response.statusText} for ${url}`);
		return response.text();
	}

	static async bytes(url: string): Promise<Uint8Array> {
		const response = await fetch(url);
		if (!response.ok) throw new Error(`${response.status}: ${response.statusText} for ${url}`);
		return new Uint8Array(await response.arrayBuffer());
	}
}
//#endregion

//#region Vocabulary builder
class VocabularyBuilder {
	#vocabulary: Vocabulary = new Vocabulary();

	static #format(color: Readonly<Color> | null): string | null {
		if (color === null) return null;
		return color.toString({ format: ColorFormats.hex, deep: true });
	}

	add(name: string, light: Readonly<Color> | null, fallbacks: string[]): void {
		const entry = new PaletteEntry();
		entry.name = name;
		entry.light = VocabularyBuilder.#format(light);
		entry.fallbacks = fallbacks;
		this.#vocabulary.entries.push(entry);
	}

	build(night: ReadonlyMap<string, Color>): Vocabulary {
		const vocabulary = this.#vocabulary;
		for (const entry of vocabulary.entries) entry.dark = VocabularyBuilder.#format(vocabulary.resolve(night, entry.name));
		return vocabulary;
	}
}
//#endregion

//#region Android source
class AndroidSource {
	static #commit: string = "45ab8f4308496e1f01026a97fcdb0d58a5274474";
	static #urlThemeColors: string = `https://raw.githubusercontent.com/DrKLO/Telegram/${AndroidSource.#commit}/TMessagesProj/src/main/java/org/telegram/ui/ActionBar/ThemeColors.java`;
	static #urlTheme: string = `https://raw.githubusercontent.com/DrKLO/Telegram/${AndroidSource.#commit}/TMessagesProj/src/main/java/org/telegram/ui/ActionBar/Theme.java`;
	static #urlNightAttheme: string = `https://raw.githubusercontent.com/DrKLO/Telegram/${AndroidSource.#commit}/TMessagesProj/src/main/assets/night.attheme`;
	static #nameWallpaperOffset: string = "wallpaperFileOffset";
	static #platformConstants: ReadonlyMap<string, number> = new Map([
		["Color.WHITE", 0xffffffff | 0],
	]);

	static #resolveExpression(expression: string, javaConstants: ReadonlyMap<string, number>): number {
		const trimmed = expression.trim();
		if (/^0[xX][0-9a-fA-F]+$/.test(trimmed)) return Number.parseInt(trimmed, 16) | 0;
		if (/^-?\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10) | 0;

		const setAlphaMatch = /^ColorUtils\.setAlphaComponent\(([^,]+),\s*(-?\d+)\s*\)$/.exec(trimmed);
		if (setAlphaMatch !== null) {
			const [, baseExpression, alphaExpression] = setAlphaMatch;
			const base = AndroidSource.#resolveExpression(baseExpression, javaConstants);
			const alpha = Number.parseInt(alphaExpression, 10) & 0xff;
			return ((alpha << 24) | (base & 0x00ffffff)) | 0;
		}

		const javaConstant = javaConstants.get(trimmed);
		if (javaConstant !== undefined) return javaConstant;

		const platformConstant = AndroidSource.#platformConstants.get(trimmed);
		if (platformConstant !== undefined) return platformConstant;

		throw new SyntaxError(`Unable to resolve Android color expression '${trimmed}'`);
	}

	static #parseLightDefaults(javaSource: string): Map<string, Color> {
		const javaConstants = new Map<string, number>();
		for (const match of javaSource.matchAll(/public static final int (\w+) = (0[xX][0-9a-fA-F]+);/g)) {
			const [, name, hex] = match;
			javaConstants.set(name, Number.parseInt(hex, 16) | 0);
		}

		const defaults = new Map<string, Color>();
		for (const match of javaSource.matchAll(/defaultColors\[key_(\w+)\]\s*=\s*([^;]+);/g)) {
			const [, name, expression] = match;
			if (name === AndroidSource.#nameWallpaperOffset) continue;
			const value = AndroidSource.#resolveExpression(expression, javaConstants);
			if (defaults.has(name)) throw new TypeError(`Duplicate Android default for '${name}'`);
			defaults.set(name, Argb.toColor(value));
		}
		return defaults;
	}

	static async build(): Promise<Vocabulary> {
		const [colorsSource, themeSource, nightText] = await Promise.all([HttpFetcher.text(AndroidSource.#urlThemeColors), HttpFetcher.text(AndroidSource.#urlTheme), HttpFetcher.text(AndroidSource.#urlNightAttheme)]);
		const light = AndroidSource.#parseLightDefaults(colorsSource);

		// Android reads and writes the string of colorKeysMap, which differs from the Java constant for some keys.
		const names = new Map<string, string>();
		for (const [, key, name] of colorsSource.matchAll(/colorKeysMap\.put\(key_(\w+), "(\w+)"\)/g)) names.set(key, name);
		names.delete(AndroidSource.#nameWallpaperOffset);

		const fallbacks = new Map<string, string>();
		for (const [, key, key2] of themeSource.matchAll(/fallbackKeys\.put\((?:Theme\.)?key_(\w+), (?:Theme\.)?key_(\w+)\)/g)) fallbacks.set(key, key2);

		const builder = new VocabularyBuilder();
		for (const [key, name] of names) {
			const fallback = names.get(fallbacks.get(key) ?? String.empty);
			builder.add(name, light.get(key) ?? null, fallback === undefined ? [] : [fallback]);
		}

		const codec = new ServerCodec();
		return builder.build(AtthemeReader.read(codec.encode(nightText), codec).colors);
	}
}
//#endregion

//#region Desktop source
class DesktopSource {
	static #commit: string = "8e18cb71103d83d7d98994ff27f0a2bca55c489c";
	static #commit2: string = "9c2fb5e7cb7f0c9150340dec8204ce5ca687a65a";
	static #urlColorsPalette: string = `https://raw.githubusercontent.com/desktop-app/lib_ui/${DesktopSource.#commit2}/ui/colors.palette`;
	static #urlNightCustomBase: string = `https://raw.githubusercontent.com/telegramdesktop/tdesktop/${DesktopSource.#commit}/Telegram/Resources/night-custom-base.tdesktop-theme`;

	static #parse(value: string, colors: ReadonlyMap<string, Color>): Color {
		if (value.startsWith("#")) return Color.parse(value, { format: ColorFormats.hex, deep: value.length > 7 });
		return ReferenceError.suppress(colors.get(value), `Unknown palette reference '${value}'`);
	}

	static async build(): Promise<Vocabulary> {
		const [palette, nightZip] = await Promise.all([HttpFetcher.text(DesktopSource.#urlColorsPalette), HttpFetcher.bytes(DesktopSource.#urlNightCustomBase)]);

		const colors = new Map<string, Color>();
		const chains = new Map<string, string[]>();
		const builder = new VocabularyBuilder();
		for (const [, name, value, alternative] of palette.matchAll(/^(\w+): (#?\w+)(?: \| (\w+))?;/gm)) {
			const parent = alternative ?? value;
			const chain = chains.get(parent);
			const fallbacks = chain === undefined ? [] : [parent, ...chain];
			const color = DesktopSource.#parse(value, colors);
			chains.set(name, fallbacks);
			colors.set(name, color);
			builder.add(name, color, fallbacks);
		}

		const { colors: night } = await DesktopTheme.parse(nightZip, new ServerCodec());
		return builder.build(night);
	}
}
//#endregion

//#region Vocabulary writer
class VocabularyWriter {
	static async write(vocabulary: Vocabulary, relativePath: string): Promise<void> {
		const uri = new URI(`../../${relativePath}`, import.meta.url);
		const json = `${JSON.stringify(Vocabulary.export(vocabulary), null, "\t")}\n`;
		await AsyncFileSystem.writeFile(uri.toPath(), json, "utf-8");
	}
}
//#endregion

//#region Vocabulary extractor
class VocabularyExtractor {
	static #pathAndroidVocabulary: string = "resources/data/telegram-android-vocabulary.json";
	static #pathDesktopVocabulary: string = "resources/data/telegram-desktop-vocabulary.json";

	static async run(): Promise<void> {
		const [android, desktop] = await Promise.all([AndroidSource.build(), DesktopSource.build()]);

		console.log(`Android vocabulary: ${android.size} keys`);
		console.log(`Desktop vocabulary: ${desktop.size} keys`);

		await VocabularyWriter.write(android, VocabularyExtractor.#pathAndroidVocabulary);
		await VocabularyWriter.write(desktop, VocabularyExtractor.#pathDesktopVocabulary);
	}
}
//#endregion

await VocabularyExtractor.run();
