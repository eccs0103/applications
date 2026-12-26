"use strict";

import "adaptive-extender/node";
import { Color } from "adaptive-extender/node";
import Zlib from "node:zlib";
import { describe, it, expect } from "vitest";
import { Vocabulary } from "../../telegram-theme-converter/models/vocabulary.js";
import { type Rule } from "../../telegram-theme-converter/models/rule.js";
import { RuleTable } from "../../telegram-theme-converter/models/rule-table.js";
import { Converter } from "../../telegram-theme-converter/services/converter.js";
import { Argb } from "../../telegram-theme-converter/services/argb.js";
import { WallpaperPainter } from "../../telegram-theme-converter/services/wallpaper-painter.js";
import { AndroidTheme } from "../../telegram-theme-converter/models/android-theme.js";
import { DesktopTheme } from "../../telegram-theme-converter/models/desktop-theme.js";
import { KeyOutcome } from "../../telegram-theme-converter/models/report.js";
import { TestData } from "./test-data.js";

const { max, min } = Math;

//#region Fixture
class Fixture {
	#android: Vocabulary;
	#desktop: Vocabulary;
	#table: RuleTable;
	#converter: Converter;

	constructor(android: Vocabulary, desktop: Vocabulary, table: RuleTable) {
		this.#android = android;
		this.#desktop = desktop;
		this.#table = table;
		this.#converter = new Converter(android, desktop, table);
	}

	static async load(): Promise<Fixture> {
		const [android, desktop, table] = await Promise.all([
			TestData.vocabulary("telegram-android-vocabulary.json"),
			TestData.vocabulary("telegram-desktop-vocabulary.json"),
			TestData.rules(),
		]);
		return new Fixture(android, desktop, table);
	}

	get android(): Vocabulary { return this.#android; }
	get desktop(): Vocabulary { return this.#desktop; }
	get table(): RuleTable { return this.#table; }
	get converter(): Converter { return this.#converter; }

	static markers(vocabulary: Vocabulary): Map<string, Color> {
		return new Map(vocabulary.entries.map((entry, index) => [entry.name, Argb.toColor(0xff000000 + index * 7919)]));
	}

	static source(rules: readonly Rule[], target: string): string | null {
		const rule = rules.find(rule => rule.target === target);
		return ReferenceError.suppress(rule, `No rule for '${target}'`).source;
	}

	async toDesktop(name: string): Promise<ReadonlyMap<string, Color>> {
		const source = AndroidTheme.parse(await TestData.fixture(name), TestData.codec);
		return (await this.#converter.androidToDesktop(source, TestData.codec)).theme.colors;
	}

	async toAndroid(name: string): Promise<ReadonlyMap<string, Color>> {
		const source = await DesktopTheme.parse(await TestData.fixture(name), TestData.codec);
		return this.#converter.desktopToAndroid(source).theme.colors;
	}
}
//#endregion

//#region Screen
class Screen {
	#vocabulary: Vocabulary;
	#colors: ReadonlyMap<string, Color>;

	constructor(vocabulary: Vocabulary, colors: ReadonlyMap<string, Color>) {
		this.#vocabulary = vocabulary;
		this.#colors = colors;
	}

	#channels(name: string, below: readonly number[]): number[] {
		const { red, green, blue, alpha } = ReferenceError.suppress(this.#vocabulary.resolve(this.#colors, name), `No color for '${name}'`);
		return [red, green, blue].map((channel, index) => channel * alpha + below[index] * (1 - alpha));
	}

	static #luminance(channels: readonly number[]): number {
		const [red, green, blue] = channels.map((channel) => {
			const value = channel / 255;
			return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	}

	contrast(front: string, back: string, base: string): number {
		const channels = this.#channels(back, this.#channels(base, [0, 0, 0]));
		const luminance = Screen.#luminance(channels);
		const luminance2 = Screen.#luminance(this.#channels(front, channels));
		return (max(luminance, luminance2) + 0.05) / (min(luminance, luminance2) + 0.05);
	}
}
//#endregion

function value(colors: ReadonlyMap<string, Color>, name: string): number {
	return Argb.fromColor(ReferenceError.suppress(colors.get(name), `Missing '${name}'`));
}

describe("RuleTable", () => {
	it("decides every key of both apps exactly once, from real keys only", async () => {
		const { android, desktop, table } = await Fixture.load();
		expect(table.android.map(rule => rule.target)).toEqual(android.entries.map(entry => entry.name));
		expect(table.desktop.map(rule => rule.target)).toEqual(desktop.entries.map(entry => entry.name));
		expect(table.android.filter(({ source }) => source !== null && !desktop.has(source))).toEqual([]);
		expect(table.desktop.filter(({ source }) => source !== null && !android.has(source))).toEqual([]);
	});

	it("has no key name shared by both apps, so a report never mixes them up", async () => {
		const { android, desktop } = await Fixture.load();
		expect(android.entries.filter(entry => desktop.has(entry.name))).toEqual([]);
	});

	it.each([
		["windowBackgroundWhite", "windowBg"],
		["windowBackgroundWhiteBlackText", "windowFg"],
		["actionBarDefault", "topBarBg"],
		["actionBarDefaultTitle", "dialogsNameFg"],
		["actionBarDefaultIcon", "menuIconFg"],
		["chats_name", "dialogsNameFg"],
		["chats_message", "dialogsTextFg"],
		["chats_date", "dialogsDateFg"],
		["chats_actionBackground", "activeButtonBg"],
		["chats_actionIcon", "activeButtonFg"],
		["chats_unreadCounter", "dialogsUnreadBg"],
		["chats_unreadCounterText", "dialogsUnreadFg"],
		["dialogButton", "lightButtonFg"],
		["avatar_text", "historyPeerUserpicFg"],
		["avatar_backgroundOrange", "historyPeer8UserpicBg"],
		["avatar_backgroundGreen", "historyPeer2UserpicBg"],
		["avatar_nameInMessageBlue", "historyPeer4NameFg"],
		["chat_inBubble", "msgInBg"],
		["chat_outBubble", "msgOutBg"],
		["chat_messageTextIn", "historyTextInFg"],
		["chat_messageTextOut", "historyTextOutFg"],
		["chat_inReplyLine", "msgInReplyBarColor"],
		["chat_inReplyNameText", "msgInServiceFg"],
		["chat_inLoader", "msgFileInBg"],
		["chat_inMediaIcon", "historyFileInIconFg"],
		["chat_serviceBackground", "msgServiceBg"],
		["chat_messagePanelBackground", "historyComposeAreaBg"],
		["chat_messagePanelIcons", "historyComposeIconFg"],
		["chat_emojiPanelIcon", "emojiIconFg"],
		["listSelectorSDK21", "windowBgRipple"],
		["buttonNeutral", "windowBgOver"],
		["chats_menuName", "windowBoldFg"],
		["chats_menuTopBackgroundCats", "mainMenuBg"],
		["chat_inDownCall", "historyCallArrowInFg"],
		["chat_adminText", "msgInDateFg"],
	])("paints Android '%s' with Desktop '%s'", async (target, source) => {
		const { table } = await Fixture.load();
		expect(Fixture.source(table.android, target)).toBe(source);
	});

	it.each([
		["windowBg", "windowBackgroundWhite"],
		["windowFg", "windowBackgroundWhiteBlackText"],
		["dialogsBg", "windowBackgroundWhite"],
		["topBarBg", "actionBarDefault"],
		["mainMenuBg", "chats_menuBackground"],
		["windowBgOver", "graySection"],
		["msgInMonoFg", "chat_messageTextIn"],
		["msgOutMonoFg", "chat_messageTextOut"],
		["sideBarBgActive", "actionBarDefault"],
		["dialogsNameFg", "chats_name"],
		["historyPeer2UserpicBg", "avatar_backgroundGreen"],
		["historyPeer8UserpicBg", "avatar_backgroundOrange"],
		["historyPeer4NameFg", "avatar_nameInMessageBlue"],
		["msgInBg", "chat_inBubble"],
		["msgOutBg", "chat_outBubble"],
		["msgServiceBg", "chat_serviceBackground"],
		["msgServiceFg", "chat_serviceText"],
		["historyFileInIconFg", "chat_inMediaIcon"],
		["emojiIconFg", "chat_emojiPanelIcon"],
		["statisticsChartLineBlue", "statisticChartLine_blue"],
		["settingsIconBg1", "color_red"],
	])("paints Desktop '%s' with Android '%s'", async (target, source) => {
		const { table } = await Fixture.load();
		expect(Fixture.source(table.desktop, target)).toBe(source);
	});
});

describe("Converter", () => {
	it("copies every color unchanged to exactly its own keys, Desktop -> Android", async () => {
		const { desktop, table, converter } = await Fixture.load();
		const markers = Fixture.markers(desktop);
		const { colors } = converter.desktopToAndroid(new DesktopTheme(markers, null)).theme;
		for (const { target, source } of table.android) {
			if (source === null) {
				expect(colors.has(target), target).toBe(false);
				continue;
			}
			expect(value(colors, target), target).toBe(value(markers, source));
		}
	});

	it("copies every color unchanged to exactly its own keys, Android -> Desktop", async () => {
		const { android, table, converter } = await Fixture.load();
		const markers = Fixture.markers(android);
		const { colors } = (await converter.androidToDesktop(new AndroidTheme(markers, null), TestData.codec)).theme;
		for (const { target, source } of table.desktop) {
			if (source === null) {
				expect(colors.has(target), target).toBe(false);
				continue;
			}
			expect(value(colors, target), target).toBe(value(markers, source));
		}
	});

	it("returns a color to its own key after both directions wherever the tables pair two keys", async () => {
		const { desktop, table, converter } = await Fixture.load();
		const markers = Fixture.markers(desktop);
		const { theme } = converter.desktopToAndroid(new DesktopTheme(markers, null));
		const { colors } = (await converter.androidToDesktop(theme, TestData.codec)).theme;
		const paired = table.desktop.filter(({ target, source }) => source !== null && Fixture.source(table.android, source) === target);
		expect(paired.length).toBeGreaterThan(150);
		for (const { target } of paired) expect(value(colors, target), target).toBe(value(markers, target));
	});

	it("fills a color the Desktop theme leaves unset from its palette parent, not from the light default", async () => {
		const { converter } = await Fixture.load();
		const dark = Color.fromRGB(16, 18, 20);
		const { colors } = converter.desktopToAndroid(new DesktopTheme(new Map([["windowBg", dark]]), null)).theme;
		for (const name of ["windowBackgroundWhite", "dialogBackground", "actionBarDefault", "chat_inBubble", "chat_messagePanelBackground", "chat_emojiPanelBackground", "chats_menuBackground"]) {
			expect(value(colors, name), name).toBe(Argb.fromColor(dark));
		}
	});

	it("fills a color the Android theme leaves unset from Android's own fallback key", async () => {
		const { converter } = await Fixture.load();
		const accent = Color.fromRGB(200, 10, 90);
		const { colors } = (await converter.androidToDesktop(new AndroidTheme(new Map([["chat_outSentCheck", accent]]), null), TestData.codec)).theme;
		expect(value(colors, "historyOutIconFg")).toBe(Argb.fromColor(accent));
	});

	it("paints outgoing file icons with the bubble on a gradient theme, and with their own color otherwise", async () => {
		const { converter } = await Fixture.load();
		const text = "chat_outBubble=#366caf\nchat_outMediaIcon=#ffffff\n";
		const plain = AndroidTheme.parse(TestData.codec.encode(text), TestData.codec);
		const gradient = AndroidTheme.parse(TestData.codec.encode(`${text}chat_outBubbleGradient=#3b8d79\n`), TestData.codec);
		expect(value((await converter.androidToDesktop(plain, TestData.codec)).theme.colors, "historyFileOutIconFg") >>> 0).toBe(0xffffffff);
		expect(value((await converter.androidToDesktop(gradient, TestData.codec)).theme.colors, "historyFileOutIconFg") >>> 0).toBe(0xff366caf);
	});

	it("leaves the service bubble to Desktop when Android computes it from the wallpaper", async () => {
		const { converter } = await Fixture.load();
		const { theme, report } = await converter.androidToDesktop(new AndroidTheme(new Map(), null), TestData.codec);
		expect(theme.colors.has("msgServiceBg")).toBe(false);
		expect(report.keysBy(KeyOutcome.defaulted)).toContain("msgServiceBg");
	});

	it("reports a source color nothing reads, and ignores a key the app itself does not know", async () => {
		const { converter } = await Fixture.load();
		const colors = new Map([["chats_menuTopShadow", Color.fromRGB(1, 2, 3)], ["windowBg", Color.fromRGB(4, 5, 6)]]);
		const { report } = await converter.androidToDesktop(new AndroidTheme(colors, null), TestData.codec);
		expect(report.keysBy(KeyOutcome.dropped)).toEqual(["chats_menuTopShadow"]);
	});
});

describe("Wallpaper made of colors", () => {
	async function pixels(lines: readonly string[]): Promise<Map<string, readonly number[]>> {
		const { colors } = AndroidTheme.parse(TestData.codec.encode(lines.join("\n")), TestData.codec);
		const picture = ReferenceError.suppress(await WallpaperPainter.paint(colors, TestData.codec), "No picture");
		const view = new DataView(picture.buffer);
		const side = view.getUint32(16);
		const length = view.getUint32(33);
		const rows = Zlib.inflateSync(picture.subarray(41, 41 + length));
		const pixel = (column: number, row: number) => [...rows.subarray(row * (side * 3 + 1) + 1 + column * 3).subarray(0, 3)];
		const last = side - 1;
		return new Map([["top left", pixel(0, 0)], ["top right", pixel(last, 0)], ["bottom left", pixel(0, last)], ["bottom right", pixel(last, last)]]);
	}

	it("keeps a single color exact in every corner", async () => {
		expect(new Set([...(await pixels(["chat_wallpaper=#282a36"])).values()].map(String))).toEqual(new Set(["40,42,54"]));
	});

	it.each([
		[-1, "bottom left", "top right"],
		[45, "bottom left", "top right"],
		[135, "top left", "bottom right"],
		[225, "top right", "bottom left"],
		[315, "bottom right", "top left"],
		[0, "bottom left", "top left"],
		[90, "top left", "top right"],
		[180, "top left", "bottom left"],
		[270, "top right", "top left"],
	])("runs a gradient of %d degrees from the %s to the %s", async (angle, start, end) => {
		const corners = await pixels(["chat_wallpaper=#ff0000", "chat_wallpaper_gradient_to=#0000ff", `chat_wallpaper_gradient_rotation=${angle}`]);
		expect(corners.get(start)).toEqual([255, 0, 0]);
		expect(corners.get(end)).toEqual([0, 0, 255]);
	});

	it("puts each of four colors in the corner Android gives it", async () => {
		const corners = await pixels(["chat_wallpaper=#ff0000", "chat_wallpaper_gradient_to=#00ff00", "key_chat_wallpaper_gradient_to2=#0000ff", "key_chat_wallpaper_gradient_to3=#ffffff"]);
		const [red, green, blue] = ReferenceError.suppress(corners.get("bottom right"), "No corner");
		expect(red).toBeGreaterThan(max(green, blue));
		const [red2, green2, blue2] = ReferenceError.suppress(corners.get("top left"), "No corner");
		expect(blue2).toBeGreaterThan(max(red2, green2));
	});

	it("wins over a picture in the same theme, and an absent or zero color leaves the picture", async () => {
		const { converter } = await Fixture.load();
		const { wallpaper } = TestData;
		const both = new AndroidTheme(new Map([["chat_wallpaper", Color.fromRGB(40, 42, 54)]]), wallpaper);
		const zero = new AndroidTheme(new Map([["chat_wallpaper", Color.fromRGB(0, 0, 0, 0)]]), wallpaper);
		const { theme, report } = await converter.androidToDesktop(both, TestData.codec);
		expect(DesktopTheme.wallpaperExtension(ReferenceError.suppress(theme.wallpaper, "No wallpaper"))).toBe("png");
		expect(report.keysBy(KeyOutcome.dropped)).toEqual([]);
		expect((await converter.androidToDesktop(zero, TestData.codec)).theme.wallpaper).toEqual(wallpaper);
	});
});

describe("Readable result on official themes", () => {
	it.each(["day-custom-base.tdesktop-theme", "night-custom-base.tdesktop-theme"])("%s stays readable on Android", async (name) => {
		const fixture = await Fixture.load();
		const screen = new Screen(fixture.android, await fixture.toAndroid(name));
		const weak: string[] = [];
		for (const [front, back, base, least] of [
			["windowBackgroundWhiteBlackText", "windowBackgroundWhite", "windowBackgroundWhite", 4.5],
			["windowBackgroundWhiteGrayText", "windowBackgroundWhite", "windowBackgroundWhite", 2.5],
			["windowBackgroundWhiteBlueText", "windowBackgroundWhite", "windowBackgroundWhite", 2.5],
			["key_graySectionText", "graySection", "windowBackgroundWhite", 2.5],
			["actionBarDefaultTitle", "actionBarDefault", "windowBackgroundWhite", 4.5],
			["actionBarDefaultIcon", "actionBarDefault", "windowBackgroundWhite", 2],
			["actionBarDefaultSubmenuItem", "actionBarDefaultSubmenuBackground", "windowBackgroundWhite", 4.5],
			["chats_name", "windowBackgroundWhite", "windowBackgroundWhite", 4.5],
			["chats_message", "windowBackgroundWhite", "windowBackgroundWhite", 2.5],
			["chats_unreadCounterText", "chats_unreadCounter", "windowBackgroundWhite", 2],
			["chats_actionIcon", "chats_actionBackground", "windowBackgroundWhite", 2],
			["chats_menuItemText", "chats_menuBackground", "windowBackgroundWhite", 4.5],
			["chats_menuName", "chats_menuTopBackgroundCats", "windowBackgroundWhite", 2],
			["dialogTextBlack", "dialogBackground", "windowBackgroundWhite", 4.5],
			["dialogButton", "dialogBackground", "windowBackgroundWhite", 2.5],
			["dialogSearchText", "dialogSearchBackground", "dialogBackground", 4.5],
			["chat_messageTextIn", "chat_inBubble", "windowBackgroundWhite", 4.5],
			["chat_messageTextOut", "chat_outBubble", "windowBackgroundWhite", 4.5],
			["chat_messageTextIn", "chat_inTextSelectionHighlight", "chat_inBubble", 4.5],
			["chat_inTimeText", "chat_inBubble", "windowBackgroundWhite", 2],
			["chat_outTimeText", "chat_outBubble", "windowBackgroundWhite", 2],
			["chat_inReplyNameText", "chat_inBubble", "windowBackgroundWhite", 2.5],
			["chat_outReplyNameText", "chat_outBubble", "windowBackgroundWhite", 2.5],
			["chat_inMediaIcon", "chat_inLoader", "chat_inBubble", 2],
			["chat_outMediaIcon", "chat_outLoader", "chat_outBubble", 2],
			["chat_inFileNameText", "chat_inBubble", "windowBackgroundWhite", 2.5],
			["chat_messagePanelText", "chat_messagePanelBackground", "windowBackgroundWhite", 4.5],
			["chat_messagePanelIcons", "chat_messagePanelBackground", "windowBackgroundWhite", 2],
			["chat_topPanelMessage", "chat_topPanelBackground", "windowBackgroundWhite", 2.5],
			["chat_botKeyboardButtonText", "chat_botKeyboardButtonBackground", "chat_emojiPanelBackground", 4.5],
			["chat_emojiPanelIcon", "chat_emojiPanelBackground", "windowBackgroundWhite", 2],
			["featuredStickers_buttonText", "featuredStickers_addButton", "windowBackgroundWhite", 2],
			["undo_infoColor", "undo_background", "windowBackgroundWhite", 4.5],
			["buttonNeutralText", "buttonNeutral", "windowBackgroundWhite", 4.5],
			["profile_title", "windowBackgroundWhite", "windowBackgroundWhite", 4.5],
			["voipgroup_nameText", "voipgroup_listViewBackground", "voipgroup_actionBar", 4.5],
		] as const) {
			const contrast = screen.contrast(front, back, base);
			if (contrast < least) weak.push(`${front} on ${back}: ${contrast.toFixed(2)}`);
		}
		expect(weak).toEqual([]);
	});

	it.each(["day.attheme", "night.attheme", "bluebubbles.attheme"])("%s stays readable on Desktop", async (name) => {
		const fixture = await Fixture.load();
		const screen = new Screen(fixture.desktop, await fixture.toDesktop(name));
		const weak: string[] = [];
		for (const [front, back, base, least] of [
			["windowFg", "windowBg", "windowBg", 4.5],
			["windowSubTextFg", "windowBg", "windowBg", 2.5],
			["windowActiveTextFg", "windowBg", "windowBg", 2.5],
			["windowFgActive", "windowBgActive", "windowBg", 2],
			["windowFgOver", "windowBgOver", "windowBg", 4.5],
			["activeButtonFg", "activeButtonBg", "boxBg", 2],
			["lightButtonFg", "lightButtonBg", "boxBg", 2.5],
			["menuIconFg", "menuBg", "windowBg", 2],
			["boxTextFg", "boxBg", "windowBg", 4.5],
			["boxTitleFg", "boxBg", "windowBg", 4.5],
			["titleFgActive", "titleBgActive", "windowBg", 4.5],
			["titleButtonFg", "titleButtonBg", "windowBg", 2],
			["dialogsNameFg", "dialogsBg", "windowBg", 4.5],
			["dialogsTextFg", "dialogsBg", "windowBg", 2.5],
			["dialogsNameFgActive", "dialogsBgActive", "windowBg", 2],
			["dialogsTextFgActive", "dialogsBgActive", "windowBg", 2],
			["dialogsUnreadFg", "dialogsUnreadBg", "windowBg", 2],
			["dialogsUnreadFgActive", "dialogsUnreadBgActive", "windowBg", 2],
			["searchedBarFg", "searchedBarBg", "windowBg", 2.5],
			["historyTextInFg", "msgInBg", "windowBg", 4.5],
			["historyTextOutFg", "msgOutBg", "windowBg", 4],
			["historyTextOutFgSelected", "msgOutBgSelected", "windowBg", 4],
			["msgInDateFg", "msgInBg", "windowBg", 2],
			["msgOutDateFg", "msgOutBg", "windowBg", 2],
			["msgInServiceFg", "msgInBg", "windowBg", 2.5],
			["msgOutServiceFg", "msgOutBg", "windowBg", 2.5],
			["msgInMonoFg", "msgInBg", "windowBg", 2.5],
			["msgOutMonoFg", "msgOutBg", "windowBg", 2.5],
			["historyFileInIconFg", "msgFileInBg", "msgInBg", 2],
			["historyFileOutIconFg", "msgFileOutBg", "msgOutBg", 2],
			["historyFileOutRadialFg", "msgFileOutBg", "msgOutBg", 2],
			["historyFileOutIconFgSelected", "msgFileOutBgSelected", "msgOutBgSelected", 2],
			["historyComposeAreaFg", "historyComposeAreaBg", "windowBg", 4.5],
			["historyComposeIconFg", "historyComposeAreaBg", "windowBg", 2],
			["emojiIconFg", "emojiPanBg", "windowBg", 2],
			["botKbColor", "botKbBg", "windowBg", 4.5],
			["sideBarTextFg", "sideBarBg", "windowBg", 2.5],
			["sideBarTextFgActive", "sideBarBgActive", "windowBg", 2.5],
			["toastFg", "toastBg", "windowBg", 4.5],
			["groupCallMembersFg", "groupCallMembersBg", "groupCallBg", 4.5],
			["callBarFg", "callBarBg", "windowBg", 2],
		] as const) {
			const contrast = screen.contrast(front, back, base);
			if (contrast < least) weak.push(`${front} on ${back}: ${contrast.toFixed(2)}`);
		}
		expect(weak).toEqual([]);
	});
});
