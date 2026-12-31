"use strict";

import "adaptive-extender/worker";
import { AndroidTheme } from "../models/android-theme.js";
import { Conversion } from "../models/conversion.js";
import { DesktopTheme } from "../models/desktop-theme.js";
import { Platform, Preview } from "../models/preview.js";
import { Refusal } from "../models/refusal.js";
import { ThemeDocument } from "../models/theme-document.js";
import { Swatch } from "../models/swatch.js";
import { type Vocabulary } from "../models/vocabulary.js";
import { ArchiveReader } from "./archive-reader.js";
import { type Codec } from "./codec.js";
import { Converter } from "./converter.js";
import { type VocabularyService } from "./vocabulary-service.js";

//#region Conversion service
interface Engine {
	android: Vocabulary;
	desktop: Vocabulary;
	converter: Converter;
}

export class ConversionService {
	static #attheme: string = ".attheme";
	static #tdesktop: string = ".tdesktop-theme";
	static #patternLink: RegExp = /^\s*WLS\s*=/m;

	#vocabularies: VocabularyService;
	#codec: Codec;
	#engine: Promise<Engine> | null = null;

	constructor(vocabularies: VocabularyService, codec: Codec) {
		this.#vocabularies = vocabularies;
		this.#codec = codec;
	}

	async #assemble(): Promise<Engine> {
		const vocabularies = this.#vocabularies;
		try {
			const [android, desktop, rules] = await Promise.all([vocabularies.loadAndroidVocabulary(), vocabularies.loadDesktopVocabulary(), vocabularies.loadRuleTable()]);
			return { android, desktop, converter: new Converter(android, desktop, rules) };
		} catch (reason) {
			this.#engine = null;
			throw Error.from(reason);
		}
	}

	#prepare(): Promise<Engine> {
		const current = this.#engine;
		if (current !== null) return current;
		const engine = this.#assemble();
		this.#engine = engine;
		return engine;
	}

	async load(): Promise<void> {
		await this.#prepare();
	}

	static #detect(name: string): Platform {
		const lowered = name.toLowerCase();
		if (lowered.endsWith(ConversionService.#attheme)) return Platform.android;
		if (lowered.endsWith(ConversionService.#tdesktop)) return Platform.desktop;
		throw new Refusal("Choose a file that ends in .attheme or .tdesktop-theme.");
	}

	static #verify(theme: ThemeDocument, vocabulary: Vocabulary): void {
		if (theme.names().values().some(name => vocabulary.has(name))) return;
		throw new Refusal("It has no Telegram colours in it. Export the theme from Telegram again.");
	}

	static #pictured(wallpaper: Readonly<Uint8Array>): boolean {
		try {
			ThemeDocument.wallpaperExtension(wallpaper);
			return true;
		} catch {
			return false;
		}
	}

	static async #open(file: File): Promise<Uint8Array> {
		if (file.size === 0) throw new Refusal("It is empty. Export the theme from Telegram again.");
		try {
			return new Uint8Array(await file.arrayBuffer());
		} catch (reason) {
			throw new Refusal("The browser could not read it. Choose it again.", { cause: reason });
		}
	}

	async #parse(bytes: Readonly<Uint8Array>): Promise<DesktopTheme> {
		try {
			return await DesktopTheme.parse(bytes, this.#codec);
		} catch (reason) {
			const message = ArchiveReader.matches(bytes) ? "It is damaged or has no theme inside. Export it from Telegram again." : "It is not a Telegram theme. Export the theme from Telegram again.";
			throw new Refusal(message, { cause: reason });
		}
	}

	async #toDesktop(engine: Engine, file: File, bytes: Readonly<Uint8Array>): Promise<Conversion> {
		const { android, desktop, converter } = engine;
		const codec = this.#codec;
		const source = AndroidTheme.parse(bytes, codec);
		ConversionService.#verify(source, android);
		const { theme, report } = await converter.androidToDesktop(source, codec);
		const { colors, wallpaper } = theme;
		let result = theme;
		let note: string | null = null;
		if (wallpaper === null) note = "This theme has no wallpaper, so Telegram shows its own.";
		if (wallpaper !== null && !ConversionService.#pictured(wallpaper)) {
			result = new DesktopTheme(colors, null);
			note = "The wallpaper in this theme is not a JPEG or PNG picture, so it was left out.";
		}
		if (source.wallpaper === null && ConversionService.#patternLink.test(codec.decode(bytes))) note = "The wallpaper picture of this theme is only a link, so it was left out.";
		const output = await result.serialize(desktop.entries.map(entry => entry.name), codec);
		const name = `${file.name.slice(0, -ConversionService.#attheme.length)}${ConversionService.#tdesktop}`;
		const swatches = Swatch.collect(report, { theme: source, vocabulary: android }, { theme: result, vocabulary: desktop });
		return new Conversion(new File([new Uint8Array(output)], name, { type: "application/zip" }), swatches, Preview.android(source, android, wallpaper), Preview.desktop(result, desktop), note);
	}

	async #toAndroid(engine: Engine, file: File, bytes: Readonly<Uint8Array>): Promise<Conversion> {
		const { android, desktop, converter } = engine;
		const codec = this.#codec;
		const source = await this.#parse(bytes);
		ConversionService.#verify(source, desktop);
		const { theme, report } = converter.desktopToAndroid(source);
		const { wallpaper } = theme;
		const note = wallpaper === null ? "This theme has no wallpaper, so Telegram shows its own." : null;
		const output = await theme.serialize(android.entries.map(entry => entry.name), codec);
		const name = `${file.name.slice(0, -ConversionService.#tdesktop.length)}${ConversionService.#attheme}`;
		const swatches = Swatch.collect(report, { theme: source, vocabulary: desktop }, { theme, vocabulary: android });
		return new Conversion(new File([new Uint8Array(output)], name, { type: "text/plain" }), swatches, Preview.desktop(source, desktop), Preview.android(theme, android, wallpaper), note);
	}

	async convert(file: File): Promise<Conversion> {
		const platform = ConversionService.#detect(file.name);
		const bytes = await ConversionService.#open(file);
		const engine = await this.#prepare();
		try {
			return await (platform === Platform.android ? this.#toDesktop(engine, file, bytes) : this.#toAndroid(engine, file, bytes));
		} catch (reason) {
			if (reason instanceof Refusal) throw reason;
			console.error(reason);
			throw new Refusal("Something in it could not be converted.", { cause: reason });
		}
	}
}
//#endregion
