"use strict";

import "adaptive-extender/core";
import { Color } from "adaptive-extender/core";
import { Vocabulary } from "../models/vocabulary.js";
import { type Rule } from "../models/rule.js";
import { RuleTable } from "../models/rule-table.js";
import { AndroidTheme } from "../models/android-theme.js";
import { DesktopTheme } from "../models/desktop-theme.js";
import { Report, KeyOutcome } from "../models/report.js";
import { WallpaperPainter } from "./wallpaper-painter.js";
import { Readability } from "./readability.js";
import { type Codec } from "./codec.js";

//#region Converter
export interface ConversionResult<T> {
	theme: T;
	report: Report;
}

interface ConversionColors {
	colors: Map<string, Color>;
	report: Report;
}

export class Converter {
	#androidVocabulary: Vocabulary;
	#desktopVocabulary: Vocabulary;
	#ruleTable: RuleTable;

	constructor(androidVocabulary: Vocabulary, desktopVocabulary: Vocabulary, ruleTable: RuleTable) {
		this.#androidVocabulary = androidVocabulary;
		this.#desktopVocabulary = desktopVocabulary;
		this.#ruleTable = ruleTable;
	}

	#convert(source: ReadonlyMap<string, Color>, vocabulary: Vocabulary, rules: readonly Rule[]): ConversionColors {
		const report = new Report();
		const colors = new Map<string, Color>();
		const read = new Set<string>();

		for (const { target, source: key, color: fixed } of rules) {
			if (fixed !== null) {
				colors.set(target, Color.parse(fixed, { deep: true }));
				report.record(target, KeyOutcome.defaulted);
				continue;
			}
			let color: Color | null = null;
			if (key !== null) {
				color = vocabulary.resolve(source, key);
				for (const name of [key, ...vocabulary.get(key).fallbacks]) read.add(name);
			}
			if (color === null) {
				report.record(target, KeyOutcome.defaulted);
				continue;
			}
			colors.set(target, new Color(color));
			report.record(target, KeyOutcome.copied, key);
		}

		for (const name of source.keys()) {
			if (!vocabulary.has(name) || read.has(name)) continue;
			report.record(name, WallpaperPainter.reads(name) ? KeyOutcome.copied : KeyOutcome.dropped, name);
		}
		return { colors, report };
	}

	async androidToDesktop(source: Readonly<AndroidTheme>, codec: Codec): Promise<ConversionResult<DesktopTheme>> {
		const { colors, report } = this.#convert(source.colors, this.#androidVocabulary, this.#ruleTable.desktop);
		for (const name of [...Readability.hiddenCode(colors), ...Readability.hiddenMenu(colors), ...Readability.hiddenIcons(colors)]) {
			colors.delete(name);
			report.revise(name, KeyOutcome.defaulted);
		}
		// Android draws the wallpaper color over the wallpaper image when a theme has both.
		const wallpaper = await WallpaperPainter.paint(source.colors, codec) ?? source.wallpaper;
		return { theme: new DesktopTheme(colors, wallpaper, false), report };
	}

	desktopToAndroid(source: Readonly<DesktopTheme>): ConversionResult<AndroidTheme> {
		const vocabulary = this.#desktopVocabulary;
		const rules = this.#ruleTable.android;
		const plain = Readability.plainSelection(source.colors, vocabulary, rules);
		const { colors, report } = this.#convert(new Map([...source.colors, ...plain]), vocabulary, rules);
		for (const name of plain.keys()) {
			if (source.colors.has(name)) report.record(name, KeyOutcome.dropped, name);
		}
		return { theme: new AndroidTheme(colors, source.wallpaper), report };
	}
}
//#endregion
