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
		return new Preview(Platform.android, Preview.#resolve(theme, vocabulary, Preview.#keysAndroid), wallpaper);
	}

	static desktop(theme: DesktopTheme, vocabulary: Vocabulary): Preview {
		const variables = Preview.#resolve(theme, vocabulary, Preview.#keysDesktop);
		if (theme.tiled) variables.set("--size-wallpaper", "auto");
		return new Preview(Platform.desktop, variables, theme.wallpaper);
	}

	get platform(): Platform { return this.#platform; }
	get variables(): ReadonlyMap<string, string> { return this.#variables; }
	get wallpaper(): Uint8Array | null { return this.#wallpaper; }

	get application(): string {
		return this.#platform === Platform.android ? "Telegram for Android" : "Telegram Desktop";
	}
}
//#endregion
