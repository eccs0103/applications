"use strict";

import "adaptive-extender/node";
import { Color, URI } from "adaptive-extender/node";
import AsyncFileSystem from "node:fs/promises";
import { afterEach, describe, it, expect, vi } from "vitest";
import { Platform } from "../../telegram-theme-converter/models/preview.js";
import { Refusal } from "../../telegram-theme-converter/models/refusal.js";
import { AndroidTheme } from "../../telegram-theme-converter/models/android-theme.js";
import { DesktopTheme } from "../../telegram-theme-converter/models/desktop-theme.js";
import { ArchiveWriter } from "../../telegram-theme-converter/services/archive-writer.js";
import { type Bridge } from "../../telegram-theme-converter/services/bridge.js";
import { ConversionService } from "../../telegram-theme-converter/services/conversion-service.js";
import { VocabularyService } from "../../telegram-theme-converter/services/vocabulary-service.js";
import { TestData } from "./test-data.js";

// adaptive-extender/worker extends IDBFactory while it loads, and Node has none
vi.hoisted(() => vi.stubGlobal("IDBFactory", class { }));

//#region Disk bridge
class DiskBridge implements Bridge {
	broken: boolean = false;

	async read(path: Readonly<URI>): Promise<string | null> {
		if (this.broken) throw new TypeError("Failed to fetch");
		return await AsyncFileSystem.readFile(path.toPath(), "utf-8");
	}
}
//#endregion

describe("ConversionService", () => {
	const create = (bridge: Bridge): ConversionService => new ConversionService(new VocabularyService(bridge, new URI("../../resources/page/", import.meta.url)), TestData.codec);
	const service = create(new DiskBridge());
	const file = (name: string, content: string | Uint8Array): File => new File([typeof content === "string" ? content : new Uint8Array(content)], name);
	const refuse = async (source: File, message: string): Promise<void> => {
		const reason = await service.convert(source).catch((error: unknown) => error);
		expect(reason).toBeInstanceOf(Refusal);
		expect(reason).toHaveProperty("message", message);
	};

	afterEach(() => vi.restoreAllMocks());

	describe("refuses", () => {
		it("a file with another extension", async () => {
			await refuse(file("photo.png", "windowBackgroundWhite=-1"), "Choose a file that ends in .attheme or .tdesktop-theme.");
		});

		it("an empty file", async () => {
			for (const name of ["theme.attheme", "theme.tdesktop-theme"]) await refuse(file(name, String.empty), "It is empty. Export the theme from Telegram again.");
		});

		it("a file the browser cannot read", async () => {
			const source = file("theme.attheme", "windowBackgroundWhite=-1");
			vi.spyOn(source, "arrayBuffer").mockRejectedValue(new Error("NotReadableError"));
			await refuse(source, "The browser could not read it. Choose it again.");
		});

		it("a text file renamed to .attheme", async () => {
			await refuse(file("notes.attheme", "Buy milk\nCall Anna\n"), "It has no Telegram colours in it. Export the theme from Telegram again.");
		});

		it("an .attheme whose keys Telegram does not know", async () => {
			await refuse(file("other.attheme", "madeUpKey=-1\n"), "It has no Telegram colours in it. Export the theme from Telegram again.");
		});

		it("a text file renamed to .tdesktop-theme", async () => {
			await refuse(file("notes.tdesktop-theme", "hello world"), "It is not a Telegram theme. Export the theme from Telegram again.");
		});

		it("a cut archive", async () => {
			const bytes = await TestData.fixture("day-custom-base.tdesktop-theme");
			await refuse(file("day.tdesktop-theme", bytes.slice(0, bytes.length / 2)), "It is damaged or has no theme inside. Export it from Telegram again.");
		});

		it("an archive without a theme inside", async () => {
			const bytes = await ArchiveWriter.write([{ name: "readme.txt", content: TestData.codec.encode("hello"), stored: true }], TestData.codec);
			await refuse(file("other.tdesktop-theme", bytes), "It is damaged or has no theme inside. Export it from Telegram again.");
		});
	});

	describe("explains the wallpaper", () => {
		const text = (lines: string): Uint8Array => TestData.codec.encode(`windowBackgroundWhite=-1\n${lines}`);
		const attach = (wallpaper: Uint8Array): Uint8Array => {
			const { codec } = TestData;
			return new Uint8Array([...text("WPS\n"), ...wallpaper, ...codec.encode("\nWPE\n")]);
		};

		it("says nothing when the picture moves to Desktop", async () => {
			const { note, file: output, source, result } = await service.convert(file("theme.attheme", attach(TestData.wallpaper)));
			expect(note).toBeNull();
			expect(source.wallpaper).toEqual(TestData.wallpaper);
			expect(result.wallpaper).toEqual(TestData.wallpaper);
			const theme = await DesktopTheme.parse(new Uint8Array(await output.arrayBuffer()), TestData.codec);
			expect(theme.wallpaper).toEqual(TestData.wallpaper);
		});

		it("says when the picture is only a link", async () => {
			const { note } = await service.convert(file("theme.attheme", text("WLS=https://attheme.org?slug=example\n")));
			expect(note).toBe("The wallpaper picture of this theme is only a link, so it was left out.");
		});

		it("leaves out a wallpaper that is not a picture and still converts", async () => {
			const { note, file: output } = await service.convert(file("theme.attheme", attach(new Uint8Array([1, 2, 3, 4, 5, 6]))));
			expect(note).toBe("The wallpaper in this theme is not a JPEG or PNG picture, so it was left out.");
			const theme = await DesktopTheme.parse(new Uint8Array(await output.arrayBuffer()), TestData.codec);
			expect(theme.wallpaper).toBeNull();
			expect(theme.colors.size).toBeGreaterThan(0);
		});

		it("says when a Desktop theme has none", async () => {
			const bytes = await new DesktopTheme(new Map([["windowBg", Color.fromRGB(255, 255, 255, 1)]]), null).serialize(["windowBg"], TestData.codec);
			const { note } = await service.convert(file("theme.tdesktop-theme", bytes));
			expect(note).toBe("This theme has no wallpaper, so Telegram shows its own.");
		});
	});

	describe("converts", () => {
		it("an Android theme into a named Desktop file", async () => {
			const conversion = await service.convert(file("My.Theme.ATTHEME", await TestData.fixture("access-granted.attheme")));
			expect(conversion.file.name).toBe("My.Theme.tdesktop-theme");
			expect(conversion.direction).toBe("Android → Desktop");
			expect(conversion.result.platform).toBe(Platform.desktop);
			const theme = await DesktopTheme.parse(new Uint8Array(await conversion.file.arrayBuffer()), TestData.codec);
			expect(theme.colors.size).toBeGreaterThan(0);
		});

		it("a Desktop theme into a named Android file", async () => {
			const conversion = await service.convert(file("day.tdesktop-theme", await TestData.fixture("day-custom-base.tdesktop-theme")));
			expect(conversion.file.name).toBe("day.attheme");
			expect(conversion.direction).toBe("Desktop → Android");
			expect(conversion.result.platform).toBe(Platform.android);
			const theme = AndroidTheme.parse(new Uint8Array(await conversion.file.arrayBuffer()), TestData.codec);
			expect(theme.colors.size).toBeGreaterThan(0);
		});

		it("after a failed load, on the next try, and does not blame the file", async () => {
			const bridge = new DiskBridge();
			const offline = create(bridge);
			const source = file("theme.attheme", "windowBackgroundWhite=-1\n");
			bridge.broken = true;
			const reason = await offline.convert(source).catch((error: unknown) => error);
			expect(reason).toBeInstanceOf(TypeError);
			expect(reason).not.toBeInstanceOf(Refusal);
			bridge.broken = false;
			expect((await offline.convert(source)).file.name).toBe("theme.tdesktop-theme");
		});
	});
});
