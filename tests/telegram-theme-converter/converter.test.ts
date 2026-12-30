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

const { max } = Math;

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

	#layer(name: string, below: Readonly<Color>): Color {
		const color = ReferenceError.suppress(this.#vocabulary.resolve(this.#colors, name), `No color for '${name}'`);
		return Color.mix(below, new Color(color).pass(1), color.alpha);
	}

	#stack(layers: readonly string[]): Color {
		return layers.reduce((below, name) => this.#layer(name, below), Color.newBlack);
	}

	contrast(front: string, layers: readonly string[]): number {
		const below = this.#stack(layers);
		return Color.contrast(this.#layer(front, below), below);
	}

	// Desktop's ChatStyle::messageStyle shades a code block itself: 75% black on a dark theme, 12% of the text color on a light one.
	contrastInCode(front: string, layers: readonly string[]): number {
		const below = this.#stack(layers);
		const window = this.#stack(["windowBg"]);
		const dark = Color.contrast(window, Color.newBlack) < Color.contrast(window, Color.newWhite);
		const text = this.#layer(front, below);
		const shaded = dark ? Color.mix(Color.newBlack, below, 63 / 255) : Color.mix(below, text, 0.12);
		return Color.contrast(this.#layer(front, shaded), shaded);
	}

	opaque(name: string): boolean {
		return ReferenceError.suppress(this.#vocabulary.resolve(this.#colors, name), `No color for '${name}'`).alpha === 1;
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
		["topBarBg", "windowBackgroundWhite"],
		["mainMenuBg", "windowBackgroundWhite"],
		["dialogsMenuIconFg", "windowBackgroundWhiteGrayIcon"],
		["boxBg", "windowBackgroundWhite"],
		["boxTextFg", "windowBackgroundWhiteBlackText"],
		["windowBgOver", "graySection"],
		["msgInMonoFg", "chat_messageTextIn"],
		["msgOutMonoFg", "chat_messageTextOut"],
		["sideBarBg", "actionBarDefault"],
		["sideBarBgActive", "windowBackgroundWhite"],
		["titleBg", "windowBackgroundWhite"],
		["dialogsBgActive", "graySection"],
		["dialogsNameFgActive", "chats_name"],
		["dialogsTextFgActive", "chats_message"],
		["dialogsUnreadBgActive", "chats_unreadCounter"],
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
		["windowBgActive", "radioBackgroundChecked"],
		["windowFgActive", "checkboxCheck"],
		["activeButtonBg", "featuredStickers_addButton"],
		["activeButtonFg", "featuredStickers_buttonText"],
		["menuBg", "windowBackgroundWhite"],
		["menuBgOver", "graySection"],
		["menuBgRipple", "actionBarActionModeDefaultSelector"],
		["groupCallMenuBg", "actionBarDefaultSubmenuBackground"],
		["groupCallMenuBgOver", "actionBarDefaultSelector"],
		["groupCallMenuBgRipple", "actionBarDefaultSelector"],
		["groupCallMembersFg", "voipgroup_nameText"],
		["trayCounterBg", null],
		["trayCounterFg", null],
		["dialogsReactionIconFg", "dialogReactionMentionBackground"],
		["historyPinnedBg", "chat_topPanelBackground"],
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
		markers.set("voipgroup_nameText", Color.newBlack);
		const { colors } = (await converter.androidToDesktop(new AndroidTheme(markers, null), TestData.codec)).theme;
		for (const { target, source, color } of table.desktop) {
			if (source === null) {
				expect(colors.get(target)?.alpha ?? null, target).toBe(color === null ? null : 0);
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

	it.each([
		["dark text of a white bubble on a dark theme", "#181919", "#ffffff", "#212121", true],
		["light text of a dark bubble on a dark theme", "#181919", "#1e2321", "#ffffff", false],
		["dark text of a white bubble on a light theme", "#ffffff", "#ffffff", "#212121", false],
	])("leaves code text to Desktop only where its code block hides it: %s", async (_, window, bubble, text, hidden) => {
		const { converter } = await Fixture.load();
		const lines = [`windowBackgroundWhite=${window}`, ...["in", "out"].map(side => `chat_${side}Bubble=${bubble}`), ...["In", "Out"].map(side => `chat_messageText${side}=${text}`)];
		const { theme, report } = await converter.androidToDesktop(AndroidTheme.parse(TestData.codec.encode(lines.join("\n")), TestData.codec), TestData.codec);
		for (const name of ["msgInMonoFg", "msgOutMonoFg"]) {
			expect(theme.colors.has(name), name).toBe(!hidden);
			expect(report.keysBy(KeyOutcome.defaulted).includes(name), name).toBe(hidden);
		}
	});

	it.each([
		["a dark menu", "#282929", false],
		["a white menu", "#ffffff", true],
	])("gives the photo viewer the theme's menu only where its white text stays readable: %s", async (_, menu, hidden) => {
		const { converter } = await Fixture.load();
		const { theme, report } = await converter.androidToDesktop(AndroidTheme.parse(TestData.codec.encode(`actionBarDefaultSubmenuBackground=${menu}`), TestData.codec), TestData.codec);
		for (const name of ["groupCallMenuBg", "groupCallMenuBgOver", "groupCallMenuBgRipple"]) {
			expect(theme.colors.has(name), name).toBe(!hidden);
			expect(report.keysBy(KeyOutcome.defaulted).includes(name), name).toBe(hidden);
		}
	});

	it.each([
		["dark icons on a dark window", "#212121", "#1a1d21", true],
		["see-through icons on a dark window", "#181919", "#10ffffff", true],
		["light icons on a dark window", "#181919", "#78fdfdff", false],
		["grey icons on a white window", "#ffffff", "#8e8e93", false],
	])("leaves the icons to Desktop only where its window hides them: %s", async (_, window, icon, hidden) => {
		const { converter } = await Fixture.load();
		const { theme, report } = await converter.androidToDesktop(AndroidTheme.parse(TestData.codec.encode(`windowBackgroundWhite=${window}\nactionBarDefaultSubmenuItemIcon=${icon}`), TestData.codec), TestData.codec);
		for (const name of ["menuIconFg", "menuIconFgOver", "menuSubmenuArrowFg"]) {
			expect(theme.colors.has(name), name).toBe(!hidden);
			expect(report.keysBy(KeyOutcome.defaulted).includes(name), name).toBe(hidden);
		}
	});

	it("keeps the gap between messages see-through on every background", async () => {
		const { converter } = await Fixture.load();
		for (const lines of ["", "chat_wallpaper=#5390d1", "chat_wallpaper=#5390d1\nchat_wallpaper_gradient_to=#abc8e0"]) {
			const { colors } = (await converter.androidToDesktop(AndroidTheme.parse(TestData.codec.encode(lines), TestData.codec), TestData.codec)).theme;
			for (const name of ["msgInShadow", "msgInShadowSelected", "msgOutShadow", "msgOutShadowSelected"]) expect(colors.get(name)?.alpha, name).toBe(0);
		}
	});

	it.each([
		["a selected bubble that hides the letters", "#ffffff", "#202020", "#f0f0f0", true],
		["a selected bubble that keeps them readable", "#ffffff", "#1e2321", "#226446", false],
		["a normal bubble that hides them even more", "#ffffff", "#ffffff", "#dddddd", false],
	])("shows a selected message as a normal one on Android only where that helps: %s", async (_, text, bubble, selected, plain) => {
		const { converter } = await Fixture.load();
		const lines = ["In", "Out"].flatMap(side => [`historyText${side}Fg: ${text};`, `msg${side}Bg: ${bubble};`, `msg${side}BgSelected: ${selected};`, `msg${side}DateFg: #808080;`, `msg${side}DateFgSelected: #101010;`]);
		const { theme, report } = converter.desktopToAndroid(await DesktopTheme.parse(TestData.codec.encode(lines.join("\n")), TestData.codec));
		for (const [side, name] of [["in", "msgInBgSelected"], ["out", "msgOutBgSelected"]]) {
			expect(value(theme.colors, `chat_${side}BubbleSelected`)).toBe(Argb.fromColor(Color.parse(plain ? bubble : selected)));
			expect(value(theme.colors, `chat_${side}TimeSelectedText`)).toBe(Argb.fromColor(Color.parse(plain ? "#808080" : "#101010")));
			expect(report.keysBy(KeyOutcome.dropped).includes(name), name).toBe(plain);
		}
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

describe("Every screen", () => {
	it.each([
		["day-custom-base.tdesktop-theme", []],
		["night-custom-base.tdesktop-theme", []],
		["access-granted.tdesktop-theme", [
			"Profile: profile_verifiedCheck on profile_verifiedBackground",
		]],
	])("%s stays readable on Android", async (name, known) => {
		const fixture = await Fixture.load();
		const screen = new Screen(fixture.android, await fixture.toAndroid(name));
		const weak: string[] = [];
		for (const [place, front, layers, least] of [
			["Settings", "windowBackgroundWhiteBlackText", ["windowBackgroundWhite"], 4.5],
			["Settings", "windowBackgroundWhiteGrayText", ["windowBackgroundWhite"], 2.5],
			["Settings", "windowBackgroundWhiteGrayText2", ["windowBackgroundWhite"], 2.5],
			["Settings", "windowBackgroundWhiteBlueText", ["windowBackgroundWhite"], 2.5],
			["Settings", "windowBackgroundWhiteBlueHeader", ["windowBackgroundWhite"], 2.5],
			["Settings", "windowBackgroundWhiteValueText", ["windowBackgroundWhite"], 2.5],
			["Settings", "windowBackgroundWhiteGrayIcon", ["windowBackgroundWhite"], 2],
			["Settings", "text_RedRegular", ["windowBackgroundWhite"], 2.5],
			["Settings, switch", "switchTrackChecked", ["windowBackgroundWhite"], 2],
			["Settings, note between groups", "windowBackgroundWhiteGrayText4", ["windowBackgroundWhite", "windowBackgroundGray"], 2],
			["Settings, section title", "key_graySectionText", ["windowBackgroundWhite", "graySection"], 2.5],
			["Header", "actionBarDefaultTitle", ["windowBackgroundWhite", "actionBarDefault"], 4.5],
			["Header", "actionBarDefaultSubtitle", ["windowBackgroundWhite", "actionBarDefault"], 2],
			["Header", "actionBarDefaultIcon", ["windowBackgroundWhite", "actionBarDefault"], 2],
			["Header, search", "actionBarDefaultSearch", ["windowBackgroundWhite", "actionBarDefault"], 4.5],
			["Header, search", "actionBarDefaultSearchPlaceholder", ["windowBackgroundWhite", "actionBarDefault"], 2],
			["Header, archive", "actionBarDefaultArchivedTitle", ["windowBackgroundWhite", "actionBarDefaultArchived"], 4.5],
			["Header, archive", "actionBarDefaultArchivedIcon", ["windowBackgroundWhite", "actionBarDefaultArchived"], 2],
			["Header, items chosen", "actionBarActionModeDefaultIcon", ["windowBackgroundWhite", "actionBarActionModeDefault"], 2],
			["Header menu", "actionBarDefaultSubmenuItem", ["windowBackgroundWhite", "actionBarDefaultSubmenuBackground"], 4.5],
			["Header menu", "actionBarDefaultSubmenuItemIcon", ["windowBackgroundWhite", "actionBarDefaultSubmenuBackground"], 2],
			["Folder tabs", "actionBarTabActiveText", ["windowBackgroundWhite", "actionBarDefault"], 2],
			["Folder tabs", "actionBarTabUnactiveText", ["windowBackgroundWhite", "actionBarDefault"], 2],
			["Chat list", "chats_name", ["windowBackgroundWhite"], 4.5],
			["Chat list", "chats_message", ["windowBackgroundWhite"], 2.5],
			["Chat list", "chats_nameMessage", ["windowBackgroundWhite"], 2.5],
			["Chat list", "chats_attachMessage", ["windowBackgroundWhite"], 2.5],
			["Chat list", "chats_draft", ["windowBackgroundWhite"], 2.5],
			["Chat list", "chats_date", ["windowBackgroundWhite"], 2],
			["Chat list", "chats_sentReadCheck", ["windowBackgroundWhite"], 2],
			["Chat list", "chats_unreadCounterText", ["windowBackgroundWhite", "chats_unreadCounter"], 2],
			["Chat list", "chats_unreadCounterText", ["windowBackgroundWhite", "chats_unreadCounterMuted"], 1.5],
			["Chat list", "chats_verifiedCheck", ["windowBackgroundWhite", "chats_verifiedBackground"], 2],
			["Chat list", "chats_actionIcon", ["windowBackgroundWhite", "chats_actionBackground"], 2],
			["Side menu", "chats_menuItemText", ["windowBackgroundWhite", "chats_menuBackground"], 4.5],
			["Side menu", "chats_menuItemIcon", ["windowBackgroundWhite", "chats_menuBackground"], 2],
			["Side menu", "chats_menuName", ["windowBackgroundWhite", "chats_menuTopBackgroundCats"], 2],
			["Dialog", "dialogTextBlack", ["windowBackgroundWhite", "dialogBackground"], 4.5],
			["Dialog", "dialogTextGray2", ["windowBackgroundWhite", "dialogBackground"], 2],
			["Dialog", "dialogTextLink", ["windowBackgroundWhite", "dialogBackground"], 2],
			["Dialog", "dialogButton", ["windowBackgroundWhite", "dialogBackground"], 2.5],
			["Dialog", "dialogIcon", ["windowBackgroundWhite", "dialogBackground"], 2],
			["Dialog, search", "dialogSearchText", ["windowBackgroundWhite", "dialogBackground", "dialogSearchBackground"], 4.5],
			["Incoming message", "chat_messageTextIn", ["windowBackgroundWhite", "chat_inBubble"], 4.5],
			["Incoming message", "chat_messageLinkIn", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Incoming message", "chat_inTimeText", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Incoming message", "chat_inReplyNameText", ["windowBackgroundWhite", "chat_inBubble"], 2.5],
			["Incoming message", "chat_inReplyMessageText", ["windowBackgroundWhite", "chat_inBubble"], 4.5],
			["Incoming message", "chat_inForwardedNameText", ["windowBackgroundWhite", "chat_inBubble"], 2.5],
			["Incoming message, selected", "chat_messageTextIn", ["windowBackgroundWhite", "chat_inBubbleSelected"], 4.5],
			["Incoming message, selected", "chat_inTimeSelectedText", ["windowBackgroundWhite", "chat_inBubbleSelected"], 1.5],
			["Incoming message, text selected", "chat_messageTextIn", ["windowBackgroundWhite", "chat_inBubble", "chat_inTextSelectionHighlight"], 4.5],
			["Outgoing message", "chat_messageTextOut", ["windowBackgroundWhite", "chat_outBubble"], 4.5],
			["Outgoing message", "chat_messageLinkOut", ["windowBackgroundWhite", "chat_outBubble"], 2],
			["Outgoing message", "chat_outTimeText", ["windowBackgroundWhite", "chat_outBubble"], 2],
			["Outgoing message", "chat_outReplyNameText", ["windowBackgroundWhite", "chat_outBubble"], 2.5],
			["Outgoing message", "chat_outSentCheckRead", ["windowBackgroundWhite", "chat_outBubble"], 2],
			["Outgoing message, selected", "chat_messageTextOut", ["windowBackgroundWhite", "chat_outBubbleSelected"], 4],
			["Outgoing message, selected", "chat_outTimeSelectedText", ["windowBackgroundWhite", "chat_outBubbleSelected"], 1.5],
			["Incoming file", "chat_inFileNameText", ["windowBackgroundWhite", "chat_inBubble"], 2.5],
			["Incoming file", "chat_inFileInfoText", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Incoming file", "chat_inMediaIcon", ["windowBackgroundWhite", "chat_inBubble", "chat_inLoader"], 2],
			["Outgoing file", "chat_outFileNameText", ["windowBackgroundWhite", "chat_outBubble"], 2.5],
			["Outgoing file", "chat_outFileInfoText", ["windowBackgroundWhite", "chat_outBubble"], 2],
			["Outgoing file", "chat_outMediaIcon", ["windowBackgroundWhite", "chat_outBubble", "chat_outLoader"], 2],
			["Voice message", "chat_inVoiceSeekbarFill", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Voice message", "chat_outVoiceSeekbarFill", ["windowBackgroundWhite", "chat_outBubble"], 2],
			["Group chat", "avatar_nameInMessageRed", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessageOrange", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessageViolet", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessageGreen", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessageCyan", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessageBlue", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "avatar_nameInMessagePink", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["Group chat", "chat_adminText", ["windowBackgroundWhite", "chat_inBubble"], 2],
			["New messages line", "chat_unreadMessagesStartText", ["windowBackgroundWhite", "chat_unreadMessagesStartBackground"], 2.5],
			["Message field", "chat_messagePanelText", ["windowBackgroundWhite", "chat_messagePanelBackground"], 4.5],
			["Message field", "chat_messagePanelHint", ["windowBackgroundWhite", "chat_messagePanelBackground"], 2],
			["Message field", "chat_messagePanelIcons", ["windowBackgroundWhite", "chat_messagePanelBackground"], 2],
			["Message field", "chat_messagePanelSend", ["windowBackgroundWhite", "chat_messagePanelBackground"], 2],
			["Pinned message", "chat_topPanelTitle", ["windowBackgroundWhite", "chat_topPanelBackground"], 2.5],
			["Pinned message", "chat_topPanelMessage", ["windowBackgroundWhite", "chat_topPanelBackground"], 2.5],
			["Bot keyboard", "chat_botKeyboardButtonText", ["chat_emojiPanelBackground", "chat_botKeyboardButtonBackground"], 4.5],
			["Emoji and stickers", "chat_emojiPanelIcon", ["windowBackgroundWhite", "chat_emojiPanelBackground"], 2],
			["Emoji and stickers", "chat_emojiPanelStickerSetName", ["windowBackgroundWhite", "chat_emojiPanelBackground"], 2],
			["Emoji and stickers", "featuredStickers_buttonText", ["windowBackgroundWhite", "featuredStickers_addButton"], 2],
			["Profile", "profile_title", ["windowBackgroundWhite"], 4.5],
			["Profile", "profile_verifiedCheck", ["windowBackgroundWhite", "profile_verifiedBackground"], 2],
			["Music player", "player_actionBarTitle", ["windowBackgroundWhite", "player_background"], 4.5],
			["Music player", "player_button", ["windowBackgroundWhite", "player_background"], 2],
			["Music player", "inappPlayerTitle", ["windowBackgroundWhite", "inappPlayerBackground"], 4.5],
			["Article page", "windowBackgroundWhiteBlackText", ["iv_background"], 4.5],
			["Group call", "voipgroup_nameText", ["voipgroup_actionBar", "voipgroup_listViewBackground"], 4.5],
			["Group call", "voipgroup_lastSeenText", ["voipgroup_actionBar", "voipgroup_listViewBackground"], 2],
			["Call bar", "returnToCallText", ["windowBackgroundWhite", "returnToCallBackground"], 2],
			["Toast", "undo_infoColor", ["windowBackgroundWhite", "undo_background"], 4.5],
			["Neutral button", "buttonNeutralText", ["windowBackgroundWhite", "buttonNeutral"], 4.5],
		] as const) {
			if (screen.contrast(front, layers) < least) weak.push(`${place}: ${front} on ${layers.at(-1)}`);
		}
		expect(weak).toEqual(known);
	});

	it.each([
		["day.attheme", []],
		["night.attheme", []],
		["bluebubbles.attheme", []],
		["access-granted.attheme", [
			"Chat list: dialogsUnreadFg on dialogsUnreadBg",
			"Chat list: dialogsVerifiedIconFg on dialogsVerifiedIconBg",
			"Chat list, open chat: dialogsUnreadFgActive on dialogsUnreadBgActive",
			"Dialog: activeButtonFg on activeButtonBg",
			"Dialog, button hovered: activeButtonFgOver on activeButtonBgOver",
			"Incoming file: historyFileInIconFg on msgFileInBg",
			"Incoming file: historyFileInRadialFg on msgFileInBg",
			"Incoming file, selected: historyFileInIconFgSelected on msgFileInBgSelected",
			"Call bar: callBarFg on callBarBg",
		]],
	])("%s stays readable on Desktop", async (name, known) => {
		const fixture = await Fixture.load();
		const screen = new Screen(fixture.desktop, await fixture.toDesktop(name));
		const weak: string[] = [];
		for (const [place, front, layers, least] of [
			["Title bar", "titleFgActive", ["windowBg", "titleBg"], 4.5],
			["Title bar", "titleFg", ["windowBg", "titleBg"], 2],
			["Title bar", "titleButtonFg", ["windowBg", "titleBg"], 2],
			["Title bar, button hovered", "titleButtonFgOver", ["windowBg", "titleBg", "titleButtonBgOver"], 2],
			["Chat list", "dialogsNameFg", ["windowBg", "dialogsBg"], 4.5],
			["Chat list", "dialogsTextFg", ["windowBg", "dialogsBg"], 2.5],
			["Chat list", "dialogsTextFgService", ["windowBg", "dialogsBg"], 2.5],
			["Chat list", "dialogsDraftFg", ["windowBg", "dialogsBg"], 2.5],
			["Chat list", "dialogsDateFg", ["windowBg", "dialogsBg"], 2],
			["Chat list", "dialogsSentIconFg", ["windowBg", "dialogsBg"], 2],
			["Chat list", "dialogsMenuIconFg", ["windowBg", "dialogsBg"], 2],
			["Chat list", "dialogsUnreadFg", ["windowBg", "dialogsBg", "dialogsUnreadBg"], 2],
			["Chat list", "dialogsUnreadFg", ["windowBg", "dialogsBg", "dialogsUnreadBgMuted"], 1.5],
			["Chat list", "dialogsVerifiedIconFg", ["windowBg", "dialogsBg", "dialogsVerifiedIconBg"], 2],
			["Chat list, row hovered", "dialogsNameFgOver", ["windowBg", "dialogsBgOver"], 4.5],
			["Chat list, row hovered", "dialogsTextFgOver", ["windowBg", "dialogsBgOver"], 2.5],
			["Chat list, row hovered", "dialogsDateFgOver", ["windowBg", "dialogsBgOver"], 2],
			["Chat list, open chat", "dialogsNameFgActive", ["windowBg", "dialogsBgActive"], 4.5],
			["Chat list, open chat", "dialogsTextFgActive", ["windowBg", "dialogsBgActive"], 2.5],
			["Chat list, open chat", "dialogsTextFgServiceActive", ["windowBg", "dialogsBgActive"], 2.5],
			["Chat list, open chat", "dialogsDateFgActive", ["windowBg", "dialogsBgActive"], 2],
			["Chat list, open chat", "dialogsUnreadFgActive", ["windowBg", "dialogsBgActive", "dialogsUnreadBgActive"], 2],
			["Search", "windowFg", ["windowBg", "filterInputActiveBg"], 4.5],
			["Search", "placeholderFg", ["windowBg", "filterInputInactiveBg"], 2],
			["Search", "searchedBarFg", ["windowBg", "searchedBarBg"], 2.5],
			["Folders bar", "sideBarTextFg", ["windowBg", "sideBarBg"], 2.5],
			["Folders bar", "sideBarTextFgActive", ["windowBg", "sideBarBgActive"], 2.5],
			["Folders bar", "sideBarIconFg", ["windowBg", "sideBarBg"], 2],
			["Folders bar", "sideBarIconFgActive", ["windowBg", "sideBarBgActive"], 2],
			["Folders bar", "sideBarBadgeFg", ["windowBg", "sideBarBg", "sideBarBadgeBg"], 2],
			["Main menu", "windowBoldFg", ["windowBg", "mainMenuBg"], 4.5],
			["Main menu", "windowSubTextFg", ["windowBg", "mainMenuBg"], 2.5],
			["Settings", "windowFg", ["windowBg", "boxBg"], 4.5],
			["Settings", "windowActiveTextFg", ["windowBg", "boxBg"], 2.5],
			["Settings", "menuIconFg", ["windowBg", "boxBg"], 2],
			["Settings, row hovered", "windowFgOver", ["windowBg", "windowBgOver"], 4.5],
			["Settings, row hovered", "windowSubTextFgOver", ["windowBg", "windowBgOver"], 2],
			["Settings, note between groups", "windowSubTextFg", ["windowBg", "boxDividerBg"], 2],
			["Settings, switch", "windowBgActive", ["windowBg", "boxBg"], 2],
			["Settings, switch", "checkboxFg", ["windowBg", "boxBg"], 1.5],
			["Settings, slider", "sliderBgActive", ["windowBg", "boxBg"], 2],
			["Dialog", "boxTextFg", ["windowBg", "boxBg"], 4.5],
			["Dialog", "boxTitleFg", ["windowBg", "boxBg"], 4.5],
			["Dialog", "boxTitleAdditionalFg", ["windowBg", "boxBg"], 2],
			["Dialog", "boxTextFgError", ["windowBg", "boxBg"], 2.5],
			["Dialog", "lightButtonFg", ["windowBg", "boxBg", "lightButtonBg"], 2.5],
			["Dialog, button hovered", "lightButtonFgOver", ["windowBg", "boxBg", "lightButtonBgOver"], 2],
			["Dialog", "attentionButtonFg", ["windowBg", "boxBg"], 2.5],
			["Dialog", "activeButtonFg", ["windowBg", "boxBg", "activeButtonBg"], 2],
			["Dialog, button hovered", "activeButtonFgOver", ["windowBg", "boxBg", "activeButtonBgOver"], 2],
			["Dialog, text field", "activeLineFg", ["windowBg", "boxBg"], 2],
			["Contacts", "contactsNameFg", ["windowBg", "contactsBg"], 4.5],
			["Contacts", "contactsStatusFg", ["windowBg", "contactsBg"], 2.5],
			["Contacts", "contactsStatusFgOnline", ["windowBg", "contactsBg"], 2],
			["Contacts, row hovered", "contactsStatusFgOver", ["windowBg", "contactsBgOver"], 2],
			["Right-click menu", "windowFg", ["windowBg"], 4.5],
			["Right-click menu", "menuIconFg", ["windowBg"], 2],
			["Right-click menu", "attentionButtonFg", ["windowBg"], 2.5],
			["Right-click menu, row hovered", "windowFgOver", ["windowBg", "windowBgOver"], 4.5],
			["Right-click menu, row hovered", "menuIconFgOver", ["windowBg", "windowBgOver"], 2],
			["Music panel", "windowFg", ["windowBg", "menuBg"], 4.5],
			["Emoji suggestions, row hovered", "windowFgOver", ["windowBg", "menuBg", "menuBgOver"], 4.5],
			["Chat header", "windowBoldFg", ["windowBg", "topBarBg"], 4.5],
			["Chat header", "windowSubTextFg", ["windowBg", "topBarBg"], 2],
			["Chat header", "menuIconFg", ["windowBg", "topBarBg"], 2],
			["Pinned message", "windowActiveTextFg", ["windowBg", "historyPinnedBg"], 2.5],
			["Pinned message", "historyComposeAreaFg", ["windowBg", "historyPinnedBg"], 4.5],
			["Incoming message", "historyTextInFg", ["windowBg", "msgInBg"], 4.5],
			["Incoming message", "historyLinkInFg", ["windowBg", "msgInBg"], 2],
			["Incoming message", "msgInDateFg", ["windowBg", "msgInBg"], 2],
			["Incoming message", "msgInServiceFg", ["windowBg", "msgInBg"], 2.5],
			["Incoming message", "msgInReplyBarColor", ["windowBg", "msgInBg"], 2],
			["Incoming message", "msgInMonoFg", ["windowBg", "msgInBg"], 2.5],
			["Incoming message, selected", "historyTextInFgSelected", ["windowBg", "msgInBgSelected"], 4.5],
			["Incoming message, selected", "msgInDateFgSelected", ["windowBg", "msgInBgSelected"], 1.5],
			["Outgoing message", "historyTextOutFg", ["windowBg", "msgOutBg"], 4],
			["Outgoing message", "historyLinkOutFg", ["windowBg", "msgOutBg"], 2],
			["Outgoing message", "msgOutDateFg", ["windowBg", "msgOutBg"], 2],
			["Outgoing message", "msgOutServiceFg", ["windowBg", "msgOutBg"], 2.5],
			["Outgoing message", "msgOutReplyBarColor", ["windowBg", "msgOutBg"], 2],
			["Outgoing message", "msgOutMonoFg", ["windowBg", "msgOutBg"], 2.5],
			["Outgoing message", "historyOutIconFg", ["windowBg", "msgOutBg"], 2],
			["Outgoing message, selected", "historyTextOutFgSelected", ["windowBg", "msgOutBgSelected"], 4],
			["Outgoing message, selected", "msgOutDateFgSelected", ["windowBg", "msgOutBgSelected"], 1.5],
			["Incoming file", "historyFileNameInFg", ["windowBg", "msgInBg"], 2.5],
			["Incoming file", "mediaInFg", ["windowBg", "msgInBg"], 2],
			["Incoming file", "historyFileInIconFg", ["windowBg", "msgInBg", "msgFileInBg"], 2],
			["Incoming file", "historyFileInRadialFg", ["windowBg", "msgInBg", "msgFileInBg"], 2],
			["Incoming file, selected", "historyFileInIconFgSelected", ["windowBg", "msgInBgSelected", "msgFileInBgSelected"], 1.5],
			["Outgoing file", "historyFileNameOutFg", ["windowBg", "msgOutBg"], 2.5],
			["Outgoing file", "mediaOutFg", ["windowBg", "msgOutBg"], 2],
			["Outgoing file", "historyFileOutIconFg", ["windowBg", "msgOutBg", "msgFileOutBg"], 2],
			["Outgoing file", "historyFileOutRadialFg", ["windowBg", "msgOutBg", "msgFileOutBg"], 2],
			["Outgoing file, selected", "historyFileOutIconFgSelected", ["windowBg", "msgOutBgSelected", "msgFileOutBgSelected"], 2],
			["Voice message", "msgWaveformInActive", ["windowBg", "msgInBg"], 2],
			["Voice message", "msgWaveformInInactive", ["windowBg", "msgInBg"], 1.2],
			["Voice message", "msgWaveformOutActive", ["windowBg", "msgOutBg"], 2],
			["Voice message", "msgWaveformOutInactive", ["windowBg", "msgOutBg"], 1.2],
			["Group chat", "historyPeer1NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer2NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer4NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer5NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer6NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer7NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "historyPeer8NameFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "rankAdminFg", ["windowBg", "msgInBg"], 2],
			["Group chat", "rankOwnerFg", ["windowBg", "msgInBg"], 2],
			["New messages line", "historyUnreadBarFg", ["windowBg", "historyUnreadBarBg"], 2.5],
			["Scroll down button", "historyToDownFg", ["windowBg", "historyToDownBg"], 2],
			["Message field", "historyComposeAreaFg", ["windowBg", "historyComposeAreaBg"], 4.5],
			["Message field", "placeholderFg", ["windowBg", "historyComposeAreaBg"], 2],
			["Message field", "historyComposeIconFg", ["windowBg", "historyComposeAreaBg"], 2],
			["Message field", "historySendIconFg", ["windowBg", "historyComposeAreaBg"], 2],
			["Message field", "historyReplyIconFg", ["windowBg", "historyComposeAreaBg"], 2],
			["Emoji and stickers", "emojiIconFg", ["windowBg", "emojiPanBg"], 2],
			["Emoji and stickers", "emojiPanHeaderFg", ["windowBg", "emojiPanBg"], 2],
			["Emoji and stickers", "windowActiveTextFg", ["windowBg", "emojiPanBg"], 2],
			["Bot keyboard", "botKbColor", ["windowBg", "botKbBg"], 4.5],
			["Music player", "mediaPlayerActiveFg", ["windowBg", "mediaPlayerBg"], 2],
			["Music player", "windowFg", ["windowBg", "mediaPlayerBg"], 4.5],
			["Photo viewer", "mediaviewCaptionFg", ["mediaviewBg", "mediaviewCaptionBg"], 4.5],
			["Photo viewer", "mediaviewControlFg", ["mediaviewBg"], 2.5],
			["Photo viewer, menu", "groupCallMembersFg", ["mediaviewBg", "groupCallMenuBg"], 4.5],
			["Article page", "windowFg", ["windowBg"], 4.5],
			["Article page", "windowSubTextFg", ["windowBg"], 2.5],
			["Article page", "windowActiveTextFg", ["windowBg"], 2.5],
			["Call", "callNameFg", ["callBgOpaque"], 4.5],
			["Call", "callStatusFg", ["callBgOpaque"], 2.5],
			["Call", "callIconFg", ["callBgOpaque", "callAnswerBg"], 1.5],
			["Call", "callIconFg", ["callBgOpaque", "callHangupBg"], 2],
			["Group call", "groupCallMembersFg", ["groupCallBg", "groupCallMembersBg"], 4.5],
			["Group call", "groupCallMemberInactiveStatus", ["groupCallBg", "groupCallMembersBg"], 2],
			["Group call", "groupCallMemberActiveStatus", ["groupCallBg", "groupCallMembersBg"], 2],
			["Call bar", "callBarFg", ["windowBg", "callBarBg"], 2],
			["Call bar", "callBarFg", ["windowBg", "callBarBgMuted"], 2],
			["Notification", "dialogsNameFg", ["windowBg", "notificationBg"], 4.5],
			["Toast", "toastFg", ["windowBg", "toastBg"], 4.5],
			["Tooltip", "tooltipFg", ["windowBg", "tooltipBg"], 4.5],
		] as const) {
			if (screen.contrast(front, layers) < least) weak.push(`${place}: ${front} on ${layers.at(-1)}`);
		}
		for (const [place, front, bubble] of [["Incoming code block", "msgInMonoFg", "msgInBg"], ["Outgoing code block", "msgOutMonoFg", "msgOutBg"]] as const) {
			if (screen.contrastInCode(front, ["windowBg", bubble]) < 2.5) weak.push(`${place}: ${front} on ${bubble}`);
		}
		expect(weak).toEqual(known);
	});

	it("gives one source to the surfaces Desktop paints side by side as one", async () => {
		const { table } = await Fixture.load();
		const names = ["windowBg", "dialogsBg", "titleBg", "sideBarBgActive", "mainMenuBg", "boxBg", "contactsBg", "lightButtonBg", "topBarBg"];
		expect(new Set(names.map(name => Fixture.source(table.desktop, name)))).toEqual(new Set(["windowBackgroundWhite"]));
	});

	it.each(["day.attheme", "night.attheme", "bluebubbles.attheme", "access-granted.attheme"])("%s fills every surface Desktop paints with nothing underneath", async (name) => {
		const fixture = await Fixture.load();
		const screen = new Screen(fixture.desktop, await fixture.toDesktop(name));
		const names = ["windowBg", "dialogsBg", "dialogsBgOver", "dialogsBgActive", "sideBarBg", "sideBarBgActive", "titleBg", "topBarBg", "boxBg", "menuBg", "emojiPanBg", "historyComposeAreaBg"];
		expect(names.filter(name => !screen.opaque(name))).toEqual([]);
	});
});

describe("Exact result", () => {
	function listing(colors: ReadonlyMap<string, Color>): string {
		return `${[...colors].map(([name, color]) => `${name} ${(Argb.fromColor(color) >>> 0).toString(16).padStart(8, "0")}`).sort().join("\n")}\n`;
	}

	it.each(["day.attheme", "night.attheme", "bluebubbles.attheme", "access-granted.attheme"])("%s gives the approved Desktop colors", async (name) => {
		const fixture = await Fixture.load();
		await expect(listing(await fixture.toDesktop(name))).toMatchFileSnapshot(`./${name}.txt`);
	});

	it.each(["day-custom-base.tdesktop-theme", "night-custom-base.tdesktop-theme", "access-granted.tdesktop-theme"])("%s gives the approved Android colors", async (name) => {
		const fixture = await Fixture.load();
		await expect(listing(await fixture.toAndroid(name))).toMatchFileSnapshot(`./${name}.txt`);
	});
});
