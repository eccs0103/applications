"use strict";

import "adaptive-extender/web";
import { type ReactElement, type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { Platform, type Preview, Screen } from "../models/preview.js";

//#region Theme drawing
export interface ThemeDrawingProps {
	preview: Preview;
	screen: Screen;
	chosen: string | null;
	label: string;
}

interface ChatRowProps {
	name: string;
	message: string;
	time: string;
	unread: number;
	selected: boolean;
	peer: string;
}

interface OptionRowProps {
	icon: string;
	name: string;
	checked: boolean;
}

function ChatRow({ name, message, time, unread, selected, peer }: ChatRowProps): ReactElement {
	return (
		<li className={selected ? "selected" : undefined} data-spots={selected ? "--color-selected" : undefined}>
			<i data-spots={peer}>{name.charAt(0)}</i>
			<b data-spots={selected ? "--color-selected-name" : "--color-name"}>{name}</b>
			<time data-spots={selected ? "--color-selected-date" : "--color-date"}>{time}</time>
			<span data-spots={selected ? "--color-selected-message" : "--color-message"}>{message}</span>
			<mark hidden={unread === 0} data-spots="--color-unread --color-count">{unread}</mark>
		</li>
	);
}

function OptionRow({ icon, name, checked }: OptionRowProps): ReactElement {
	return (
		<li>
			<span className="icon" data-icon={icon} data-spots="--color-row-icon"></span>
			<span data-spots="--color-row-text">{name}</span>
			<s data-checked={checked} data-spots={checked ? "--color-on --color-knob" : "--color-off --color-knob"}></s>
		</li>
	);
}

export function ThemeDrawing({ preview, screen, chosen, label }: ThemeDrawingProps): ReactElement {
	const { platform } = preview;
	const refDrawing: RefObject<HTMLDivElement | null> = useRef(null);

	useLayoutEffect(() => {
		const divDrawing = refDrawing.current;
		if (divDrawing === null) return;
		const { style } = divDrawing;
		const { variables, wallpaper } = preview;
		for (const [name, value] of variables) style.setProperty(name, value);
		if (wallpaper === null) return () => divDrawing.removeAttribute("style");
		const url = URL.createObjectURL(new Blob([new Uint8Array(wallpaper)]));
		style.setProperty("--url-wallpaper", `url("${url}")`);
		return () => {
			divDrawing.removeAttribute("style");
			URL.revokeObjectURL(url);
		};
	}, [preview]);

	useEffect(() => {
		const divDrawing = refDrawing.current;
		if (divDrawing === null) return;
		const spots = preview.spots(chosen).flatMap(variable => Array.from(divDrawing.querySelectorAll(`[data-spots~="${variable}"]`)));
		for (const spot of spots) spot.classList.add("lit");
		return () => {
			for (const spot of spots) spot.classList.remove("lit");
		};
	}, [preview, chosen]);

	return (
		<div ref={refDrawing} className="drawing rounded" data-platform={platform} data-screen={screen} role="img" aria-label={label}>
			<nav data-spots="--color-back">
				<header hidden={platform === Platform.desktop} data-spots="--color-bar --color-title">Telegram</header>
				<ul>
					<ChatRow name="Design team" message="Anna: the new icons are in" time="14:02" unread={3} selected={false} peer="--color-peer-1 --color-letter" />
					<ChatRow name="Mark" message="See you at six" time="13:40" unread={0} selected={platform === Platform.desktop} peer="--color-peer-2 --color-letter" />
					<ChatRow name="Family" message="Photo" time="12:15" unread={1} selected={false} peer="--color-peer-3 --color-letter" />
					<ChatRow name="Saved messages" message="theme.attheme" time="Mon" unread={0} selected={false} peer="--color-peer-4 --color-letter" />
				</ul>
			</nav>
			<section>
				<header data-spots="--color-bar --color-title">Mark</header>
				<div className="talk" data-spots="--color-wallpaper">
					<em data-spots="--color-service --color-service-text">Today</em>
					<p data-spots="--color-in --color-in-text">Did you try the <u data-spots="--color-link">new theme</u>? <time data-spots="--color-in-time">13:38</time></p>
					<p className="out" data-spots="--color-out --color-out-top --color-out-text">Yes, it looks the same on my PC <time data-spots="--color-out-time">13:39</time></p>
					<p data-spots="--color-in --color-in-text">See you at six <time data-spots="--color-in-time">13:40</time></p>
					<ul className="popup" data-spots="--color-menu">
						<li data-spots="--color-menu-text"><span className="icon" data-icon="reply" data-spots="--color-menu-icon"></span>Reply</li>
						<li data-spots="--color-menu-text"><span className="icon" data-icon="copy" data-spots="--color-menu-icon"></span>Copy</li>
						<li className="danger" data-spots="--color-danger"><span className="icon" data-icon="trash"></span>Delete</li>
					</ul>
				</div>
				<footer data-spots="--color-panel --color-hint">
					<span>Message</span>
					<span className="icon" data-icon="send" data-spots="--color-send"></span>
				</footer>
			</section>
			<article data-spots="--color-row">
				<header data-spots="--color-bar --color-title">Settings</header>
				<h4 data-spots="--color-accent">Notifications</h4>
				<ul>
					<OptionRow icon="bell" name="Sounds" checked={true} />
					<OptionRow icon="lock" name="Passcode" checked={false} />
					<OptionRow icon="comments" name="Previews" checked={true} />
				</ul>
			</article>
			<aside data-spots="--color-photo">
				<span className="icon" data-icon="gear" data-spots="--color-photo-icon"></span>
				<ul className="popup" data-spots="--color-photo-menu">
					<li data-spots="--color-photo-text">Save as</li>
					<li data-spots="--color-photo-text">Copy photo</li>
					<li data-spots="--color-photo-text">Show in chat</li>
				</ul>
			</aside>
		</div>
	);
}
//#endregion
