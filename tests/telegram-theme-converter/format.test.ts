"use strict";

import "adaptive-extender/node";
import { Color } from "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { AtthemeReader } from "../../telegram-theme-converter/services/attheme-reader.js";
import { AtthemeWriter } from "../../telegram-theme-converter/services/attheme-writer.js";
import { PaletteReader } from "../../telegram-theme-converter/services/palette-reader.js";
import { PaletteWriter } from "../../telegram-theme-converter/services/palette-writer.js";
import { ArchiveReader } from "../../telegram-theme-converter/services/archive-reader.js";
import { ArchiveWriter } from "../../telegram-theme-converter/services/archive-writer.js";
import { Argb } from "../../telegram-theme-converter/services/argb.js";
import { AndroidTheme } from "../../telegram-theme-converter/models/android-theme.js";
import { DesktopTheme } from "../../telegram-theme-converter/models/desktop-theme.js";
import { TestData } from "./test-data.js";

function sameColor(color: Readonly<Color>, color2: Readonly<Color>): boolean {
	return Argb.fromColor(color) === Argb.fromColor(color2);
}

function sameColors(colors: ReadonlyMap<string, Color>, colors2: ReadonlyMap<string, Color>): boolean {
	if (colors.size !== colors2.size) return false;
	for (const [name, color] of colors) {
		const other = colors2.get(name);
		if (other === undefined) return false;
		if (!sameColor(color, other)) return false;
	}
	return true;
}

describe("Argb", () => {
	it("round-trips signed 32-bit ARGB integers through Color", () => {
		for (const value of [-1, 0, -14709290, -10177041, 1, 0x5affffff | 0, -2147483648, 2147483647]) {
			const color = Argb.toColor(value);
			expect(Argb.fromColor(color)).toBe(value);
		}
	});
});

describe("Exact colors", () => {
	it("writes all 256 alpha values unchanged in both formats", () => {
		const colors = new Map<string, Color>();
		for (let alpha = 0; alpha < 256; alpha++) colors.set(`key${alpha}`, Argb.toColor(((alpha << 24) | 0x123456) | 0));
		const order = [...colors.keys()];
		const { colors: android } = AtthemeReader.read(AtthemeWriter.writeText(colors, order, -1, TestData.codec), TestData.codec);
		const desktop = PaletteReader.read(TestData.codec.decode(PaletteWriter.write(colors, order, TestData.codec)));
		const alphas = order.map((name, index) => index);
		expect([...android.values()].map(color => Argb.fromColor(color) >>> 24)).toEqual(alphas);
		expect([...desktop.values()].map(color => Argb.fromColor(color) >>> 24)).toEqual(alphas);
	});
});

describe("AtthemeReader / AtthemeWriter", () => {
	it("round-trips a color map with no wallpaper", () => {
		const colors = new Map<string, Color>([
			["windowBackgroundWhite", Color.fromRGB(255, 255, 255, 1)],
			["chat_inBubble", Color.fromRGB(10, 20, 30, 0.5)],
		]);
		const order = [...colors.keys()];
		const bytes = AtthemeWriter.writeText(colors, order, -1, TestData.codec);
		const { colors: parsed, wallpaper } = AtthemeReader.read(bytes, TestData.codec);
		expect(wallpaper).toBeNull();
		expect(sameColors(parsed, colors)).toBe(true);
	});

	it("keeps a key exactly as Telegram names it in the file and skips wallpaperFileOffset", () => {
		const text = "key_graySectionText=-7762802\nwallpaperFileOffset=1234\nchat_status=-1\n";
		const { colors } = AtthemeReader.read(new TextEncoder().encode(text), TestData.codec);
		expect([...colors.keys()]).toEqual(["key_graySectionText", "chat_status"]);
	});

	it("reads '#' colors, a wallpaper link and stray lines the way Android does", () => {
		const text = "WLS=https://t.me/bg/abc?mode=blur\nend\nchat_inBubble=#102030\nchat_outBubble=#80102030\nchat_status=oops\n";
		const { colors } = AtthemeReader.read(new TextEncoder().encode(text), TestData.codec);
		const values = [...colors].map(([name, color]) => [name, Argb.fromColor(color) >>> 0]);
		expect(values).toEqual([["chat_inBubble", 0xff102030], ["chat_outBubble", 0x80102030], ["chat_status", 0]]);
	});

	it("makes the four backgrounds opaque that Android always draws opaque", () => {
		const text = "windowBackgroundWhite=#00102030\nwindowBackgroundGray=#10102030\nactionBarDefault=#80102030\nactionBarDefaultArchived=#01102030\nchat_inBubble=#80102030\n";
		const { colors } = AtthemeReader.read(new TextEncoder().encode(text), TestData.codec);
		expect([...colors.values()].map(color => Argb.fromColor(color) >>> 24)).toEqual([255, 255, 255, 255, 128]);
	});

	it("names every color the way Telegram Android loads it", async () => {
		const android = await TestData.vocabulary("telegram-android-vocabulary.json");
		for (const name of ["listSelectorSDK21", "chat_adminText", "chat_inDownCall", "chat_outUpCall", "chat_inAudioPerfomerText", "key_sheet_other", "chat_serviceBackground"]) expect(android.has(name), name).toBe(true);
		for (const name of ["listSelector", "chat_inAdminText", "chat_inGreenCall", "chat_outGreenCall", "chat_inAudioPerformerText", "sheet_other", "starsGradient1"]) expect(android.has(name), name).toBe(false);
	});

	it("reproduces official sample files byte-for-byte on a read/rewrite round trip for the keys they declare", async () => {
		for (const name of ["day.attheme", "night.attheme", "bluebubbles.attheme"]) {
			const bytes = await TestData.fixture(name);
			const { colors, wallpaper } = AtthemeReader.read(bytes, TestData.codec);
			expect(wallpaper).toBeNull();
			const order = [...colors.keys()];
			const rewritten = AtthemeWriter.writeText(colors, order, -1, TestData.codec);
			const { colors: reparsed } = AtthemeReader.read(rewritten, TestData.codec);
			expect(sameColors(reparsed, colors)).toBe(true);
		}
	});

	it("finds the WPS/WPE markers at an arbitrary, independently-computed offset", () => {
		const { wallpaper: sample } = TestData;
		const { markerWallpaperStart: start, markerWallpaperEnd: end } = AtthemeReader;
		const prefix = new TextEncoder().encode("chat_wallpaper=-1\n");
		const bytes = new Uint8Array(prefix.length + start.length + sample.length + end.length);
		bytes.set(prefix, 0);
		bytes.set(start, prefix.length);
		bytes.set(sample, prefix.length + start.length);
		bytes.set(end, prefix.length + start.length + sample.length);

		const parsed = AtthemeReader.read(bytes, TestData.codec);
		const wallpaper = ReferenceError.suppress(parsed.wallpaper, "Expected a parsed wallpaper");
		expect([...wallpaper]).toEqual([...sample]);
	});
});

describe("AndroidTheme", () => {
	it("computes a wallpaperFileOffset that survives a serialize/parse round trip, with no wallpaper", async () => {
		const colors = new Map<string, Color>([["windowBackgroundWhite", Color.fromRGB(1, 2, 3, 1)]]);
		const theme = new AndroidTheme(colors, null);
		const bytes = await theme.serialize([...colors.keys()], TestData.codec);
		const parsed = AndroidTheme.parse(bytes, TestData.codec);
		expect(parsed.wallpaper).toBeNull();
		expect(sameColors(parsed.colors, colors)).toBe(true);
	});

	it("computes a wallpaperFileOffset that survives a serialize/parse round trip, with a wallpaper", async () => {
		const { wallpaper: sample } = TestData;
		const colors = new Map<string, Color>([
			["windowBackgroundWhite", Color.fromRGB(1, 2, 3, 1)],
			["chat_wallpaper", Color.fromRGB(200, 200, 200, 1)],
		]);
		const theme = new AndroidTheme(colors, sample);
		const order = [...colors.keys()];
		const bytes = await theme.serialize(order, TestData.codec);
		const parsed = AndroidTheme.parse(bytes, TestData.codec);

		const wallpaper = ReferenceError.suppress(parsed.wallpaper, "Expected a parsed wallpaper");
		expect([...wallpaper]).toEqual([...sample]);
		expect(sameColors(parsed.colors, colors)).toBe(true);
	});
});

describe("PaletteReader / PaletteWriter", () => {
	it("round-trips a color map", () => {
		const colors = new Map<string, Color>([
			["windowBg", Color.fromRGB(255, 255, 255, 1)],
			["windowFg", Color.fromRGB(0, 0, 0, 1)],
		]);
		const order = [...colors.keys()];
		const bytes = PaletteWriter.write(colors, order, TestData.codec);
		const parsed = PaletteReader.read(new TextDecoder("utf-8").decode(bytes));
		expect(sameColors(parsed, colors)).toBe(true);
	});

	it("reads references, both comment styles and several colors on one line", () => {
		const text = "/* a: #000000;\n*/ a: #FF0000; b: a; // b: #000000;\nc\n:\n#00ff0080;";
		const colors = PaletteReader.read(text);
		expect([...colors].map(([name, color]) => [name, Argb.fromColor(color) >>> 0])).toEqual([["a", 0xffff0000], ["b", 0xffff0000], ["c", 0x8000ff00]]);
	});

	it("skips a reference to a color not set before it, like Desktop, and rejects broken syntax", () => {
		expect(PaletteReader.read("windowFgOver: windowFg; windowFg: #ffffff;").has("windowFgOver")).toBe(false);
		expect(() => PaletteReader.read("windowBg #ffffff;")).toThrow(SyntaxError);
	});

	it("reproduces official sample files on a read/rewrite round trip", async () => {
		for (const name of ["day-custom-base.tdesktop-theme", "night-custom-base.tdesktop-theme"]) {
			const bytes = await TestData.fixture(name);
			const entries = await ArchiveReader.read(bytes, TestData.codec);
			const entry = ArchiveReader.find(entries, ["colors.tdesktop-theme", "colors.tdesktop-palette"]);
			const [, palette] = ReferenceError.suppress(entry, `No palette entry in '${name}'`);
			const colors = PaletteReader.read(new TextDecoder("utf-8").decode(palette));
			const order = [...colors.keys()];
			const rewritten = PaletteWriter.write(colors, order, TestData.codec);
			const reparsed = PaletteReader.read(new TextDecoder("utf-8").decode(rewritten));
			expect(sameColors(reparsed, colors)).toBe(true);
		}
	});
});

describe("ArchiveReader / ArchiveWriter", () => {
	it("round-trips stored and deflated entries", async () => {
		const { wallpaper: sample } = TestData;
		const text = new TextEncoder().encode("windowBg: #ffffffff;\n");
		const entries = [
			{ name: "colors.tdesktop-theme", content: text, stored: false },
			{ name: "background.jpg", content: sample, stored: true },
		];
		const archive = await ArchiveWriter.write(entries, TestData.codec);
		const parsed = await ArchiveReader.read(archive, TestData.codec);

		expect(parsed.size).toBe(2);
		const palette = ReferenceError.suppress(parsed.get("colors.tdesktop-theme"), "Missing palette entry");
		const wallpaper = ReferenceError.suppress(parsed.get("background.jpg"), "Missing wallpaper entry");
		expect([...palette]).toEqual([...text]);
		expect([...wallpaper]).toEqual([...sample]);
	});

	it("finds entries case-insensitively", async () => {
		const archive = await ArchiveWriter.write([{ name: "Colors.TDesktop-Theme", content: new Uint8Array([1]), stored: true }], TestData.codec);
		const parsed = await ArchiveReader.read(archive, TestData.codec);
		const found = ArchiveReader.find(parsed, ["colors.tdesktop-theme"]);
		expect(found).not.toBeNull();
	});

	it("reproduces the official sample archives on a decompress/recompress round trip", async () => {
		for (const name of ["day-custom-base.tdesktop-theme", "night-custom-base.tdesktop-theme"]) {
			const bytes = await TestData.fixture(name);
			const entries = await ArchiveReader.read(bytes, TestData.codec);
			const rebuilt = await ArchiveWriter.write([...entries].map(([key, content]) => ({ name: key, content, stored: false })), TestData.codec);
			const reparsed = await ArchiveReader.read(rebuilt, TestData.codec);
			expect(reparsed.size).toBe(entries.size);
			for (const [key, content] of entries) {
				const content2 = ReferenceError.suppress(reparsed.get(key), `Missing entry '${key}'`);
				expect([...content2]).toEqual([...content]);
			}
		}
	});
});

describe("DesktopTheme", () => {
	it("round-trips colors with no wallpaper", async () => {
		const colors = new Map<string, Color>([["windowBg", Color.fromRGB(1, 2, 3, 1)]]);
		const theme = new DesktopTheme(colors, null);
		const bytes = await theme.serialize([...colors.keys()], TestData.codec);
		const parsed = await DesktopTheme.parse(bytes, TestData.codec);
		expect(parsed.wallpaper).toBeNull();
		expect(parsed.tiled).toBe(false);
		expect(sameColors(parsed.colors, colors)).toBe(true);
	});

	it("round-trips a non-tiled wallpaper under 'background.<ext>'", async () => {
		const { wallpaper: sample } = TestData;
		const colors = new Map<string, Color>([["windowBg", Color.fromRGB(1, 2, 3, 1)]]);
		const theme = new DesktopTheme(colors, sample, false);
		const bytes = await theme.serialize([...colors.keys()], TestData.codec);
		const parsed = await DesktopTheme.parse(bytes, TestData.codec);
		expect(parsed.tiled).toBe(false);
		const wallpaper = ReferenceError.suppress(parsed.wallpaper, "Expected a parsed wallpaper");
		expect([...wallpaper]).toEqual([...sample]);
	});

	it("round-trips a tiled wallpaper under 'tiled.<ext>'", async () => {
		const { wallpaper: sample } = TestData;
		const colors = new Map<string, Color>([["windowBg", Color.fromRGB(1, 2, 3, 1)]]);
		const theme = new DesktopTheme(colors, sample, true);
		const bytes = await theme.serialize([...colors.keys()], TestData.codec);
		const parsed = await DesktopTheme.parse(bytes, TestData.codec);
		expect(parsed.tiled).toBe(true);
		const wallpaper = ReferenceError.suppress(parsed.wallpaper, "Expected a parsed wallpaper");
		expect([...wallpaper]).toEqual([...sample]);
	});

	it("parses official sample archives without error", async () => {
		for (const name of ["day-custom-base.tdesktop-theme", "night-custom-base.tdesktop-theme"]) {
			const bytes = await TestData.fixture(name);
			const theme = await DesktopTheme.parse(bytes, TestData.codec);
			expect(theme.colors.size).toBeGreaterThan(0);
		}
	});

	it("reads a theme saved as plain palette text, not only a zip", async () => {
		const { colors, wallpaper } = await DesktopTheme.parse(new TextEncoder().encode("windowBg: #101214;\nboxBg: windowBg;\n"), TestData.codec);
		expect(wallpaper).toBeNull();
		expect([...colors].map(([name, color]) => [name, Argb.fromColor(color) >>> 0])).toEqual([["windowBg", 0xff101214], ["boxBg", 0xff101214]]);
	});

	it("reads 'colors.tdesktop-theme' first when both palettes are in the zip, like Desktop", async () => {
		const archive = await ArchiveWriter.write([
			{ name: "colors.tdesktop-palette", content: new TextEncoder().encode("windowBg: #000000;"), stored: true },
			{ name: "colors.tdesktop-theme", content: new TextEncoder().encode("windowBg: #ffffff;"), stored: true },
		], TestData.codec);
		const { colors } = await DesktopTheme.parse(archive, TestData.codec);
		expect([...colors.values()].map(color => Argb.fromColor(color))).toEqual([-1]);
	});
});
