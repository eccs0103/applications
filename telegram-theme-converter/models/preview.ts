"use strict";

import "adaptive-extender/core";
import { ColorFormats } from "adaptive-extender/core";
import { type AndroidTheme } from "./android-theme.js";
import { type DesktopTheme } from "./desktop-theme.js";
import { type ThemeDocument } from "./theme-document.js";
import { type Vocabulary } from "./vocabulary.js";

//#region Preview
export enum Platform {
	android = "Android",
	desktop = "Desktop",
}

export enum Screen {
	chats = "Chats",
	chat = "Chat",
	menu = "Menu",
	settings = "Settings",
	photo = "Photo",
}

export class Preview {
	static #keysAndroid: readonly (readonly [string, string])[] = Object.freeze([
		["--color-back", "windowBackgroundWhite"],
		["--color-bar", "actionBarDefault"],
		["--color-title", "actionBarDefaultTitle"],
		["--color-name", "chats_name"],
		["--color-message", "chats_message"],
		["--color-date", "chats_date"],
		["--color-unread", "chats_unreadCounter"],
		["--color-count", "chats_unreadCounterText"],
		["--color-letter", "avatar_text"],
		["--color-peer-1", "avatar_backgroundRed"],
		["--color-peer-2", "avatar_backgroundBlue"],
		["--color-peer-3", "avatar_backgroundGreen"],
		["--color-peer-4", "avatar_backgroundViolet"],
		["--color-in", "chat_inBubble"],
		["--color-in-text", "chat_messageTextIn"],
		["--color-in-time", "chat_inTimeText"],
		["--color-out", "chat_outBubble"],
		["--color-out-top", "chat_outBubbleGradient"],
		["--color-out-text", "chat_messageTextOut"],
		["--color-out-time", "chat_outTimeText"],
		["--color-wallpaper", "chat_wallpaper"],
		["--color-service", "chat_serviceBackground"],
		["--color-service-text", "chat_serviceText"],
		["--color-panel", "chat_messagePanelBackground"],
		["--color-hint", "chat_messagePanelHint"],
		["--color-send", "chat_messagePanelSend"],
		["--color-link", "chat_messageLinkIn"],
		["--color-menu", "actionBarDefaultSubmenuBackground"],
		["--color-menu-text", "actionBarDefaultSubmenuItem"],
		["--color-menu-icon", "actionBarDefaultSubmenuItemIcon"],
		["--color-danger", "text_RedRegular"],
		["--color-row", "windowBackgroundWhite"],
		["--color-row-text", "windowBackgroundWhiteBlackText"],
		["--color-row-icon", "windowBackgroundWhiteGrayIcon"],
		["--color-accent", "windowBackgroundWhiteBlueHeader"],
		["--color-on", "switchTrackChecked"],
		["--color-off", "switchTrack"],
		["--color-knob", "windowBackgroundWhite"],
	]);
	// Android paints the photo viewer in fixed colors that no theme changes (PhotoViewer.redrawPopup).
	static #fixedAndroid: readonly (readonly [string, string])[] = Object.freeze([
		["--color-photo", "#000000"],
		["--color-photo-icon", "#ffffff"],
		["--color-photo-menu", "#222222f9"],
		["--color-photo-text", "#ffffff"],
	]);
	static #keysDesktop: readonly (readonly [string, string])[] = Object.freeze([
		["--color-back", "dialogsBg"],
		["--color-bar", "topBarBg"],
		["--color-title", "dialogsNameFg"],
		["--color-name", "dialogsNameFg"],
		["--color-message", "dialogsTextFg"],
		["--color-date", "dialogsDateFg"],
		["--color-unread", "dialogsUnreadBg"],
		["--color-count", "dialogsUnreadFg"],
		["--color-selected", "dialogsBgActive"],
		["--color-selected-name", "dialogsNameFgActive"],
		["--color-selected-message", "dialogsTextFgActive"],
		["--color-selected-date", "dialogsDateFgActive"],
		["--color-letter", "historyPeerUserpicFg"],
		["--color-peer-1", "historyPeer1UserpicBg"],
		["--color-peer-2", "historyPeer4UserpicBg"],
		["--color-peer-3", "historyPeer2UserpicBg"],
		["--color-peer-4", "historyPeer5UserpicBg"],
		["--color-in", "msgInBg"],
		["--color-in-text", "historyTextInFg"],
		["--color-in-time", "msgInDateFg"],
		["--color-out", "msgOutBg"],
		["--color-out-text", "historyTextOutFg"],
		["--color-out-time", "msgOutDateFg"],
		["--color-service", "msgServiceBg"],
		["--color-service-text", "msgServiceFg"],
		["--color-panel", "historyComposeAreaBg"],
		["--color-hint", "placeholderFg"],
		["--color-send", "historySendIconFg"],
		["--color-link", "historyLinkInFg"],
		["--color-menu", "windowBg"],
		["--color-menu-text", "windowFg"],
		["--color-menu-icon", "menuIconFg"],
		["--color-danger", "attentionButtonFg"],
		["--color-row", "boxBg"],
		["--color-row-text", "windowBoldFg"],
		["--color-row-icon", "menuIconFg"],
		["--color-accent", "windowActiveTextFg"],
		["--color-on", "windowBgActive"],
		["--color-off", "menuIconFg"],
		["--color-knob", "windowBg"],
		["--color-photo", "mediaviewBg"],
		["--color-photo-icon", "mediaviewControlFg"],
		["--color-photo-menu", "groupCallMenuBg"],
		["--color-photo-text", "groupCallMembersFg"],
	]);

	#platform: Platform;
	#variables: Map<string, string>;
	#wallpaper: Uint8Array | null;

	constructor(platform: Platform, variables: ReadonlyMap<string, string>, wallpaper: Uint8Array | null) {
		this.#platform = platform;
		this.#variables = new Map(variables);
		this.#wallpaper = wallpaper;
	}

	static #resolve(theme: ThemeDocument, vocabulary: Vocabulary, keys: Iterable<readonly [string, string]>): Map<string, string> {
		const { colors } = theme;
		const variables = new Map<string, string>();
		for (const [variable, key] of keys) {
			const color = vocabulary.resolve(colors, key);
			if (color === null) continue;
			variables.set(variable, color.toString({ format: ColorFormats.hex, deep: true }));
		}
		return variables;
	}

	static android(theme: AndroidTheme, vocabulary: Vocabulary, wallpaper: Uint8Array | null): Preview {
		const variables = Preview.#resolve(theme, vocabulary, Preview.#keysAndroid);
		for (const [variable, color] of Preview.#fixedAndroid) variables.set(variable, color);
		return new Preview(Platform.android, variables, wallpaper);
	}

	static desktop(theme: DesktopTheme, vocabulary: Vocabulary): Preview {
		const variables = Preview.#resolve(theme, vocabulary, Preview.#keysDesktop);
		if (theme.tiled) variables.set("--size-wallpaper", "auto");
		return new Preview(Platform.desktop, variables, theme.wallpaper);
	}

	get platform(): Platform { return this.#platform; }
	get variables(): ReadonlyMap<string, string> { return this.#variables; }
	get wallpaper(): Uint8Array | null { return this.#wallpaper; }

	spots(key: string | null): string[] {
		const keys = this.#platform === Platform.android ? Preview.#keysAndroid : Preview.#keysDesktop;
		const variables: string[] = [];
		for (const [variable, name] of keys) {
			if (name === key) variables.push(variable);
		}
		return variables;
	}

	get application(): string {
		return this.#platform === Platform.android ? "Telegram for Android" : "Telegram Desktop";
	}
}
//#endregion
