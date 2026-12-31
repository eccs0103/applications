"use strict";

import "adaptive-extender/web";
import { type ReactElement, type RefObject, useLayoutEffect, useRef } from "react";
import { Platform, type Preview, Screen } from "../models/preview.js";

//#region Theme drawing
export interface ThemeDrawingProps {
	preview: Preview;
	screen: Screen;
	label: string;
}

interface ChatRowProps {
	name: string;
	message: string;
	time: string;
	unread: number;
	selected: boolean;
}

interface OptionRowProps {
	icon: string;
	name: string;
	checked: boolean;
}

function ChatRow({ name, message, time, unread, selected }: ChatRowProps): ReactElement {
	return (
		<li className={selected ? "selected" : undefined}>
			<i>{name.charAt(0)}</i>
			<b>{name}</b>
			<time>{time}</time>
			<span>{message}</span>
			<mark hidden={unread === 0}>{unread}</mark>
		</li>
	);
}

function OptionRow({ icon, name, checked }: OptionRowProps): ReactElement {
	return (
		<li>
			<span className="icon" data-icon={icon}></span>
			<span>{name}</span>
			<s data-checked={checked}></s>
		</li>
	);
}

export function ThemeDrawing({ preview, screen, label }: ThemeDrawingProps): ReactElement {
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

	return (
		<div ref={refDrawing} className="drawing rounded" data-platform={platform} data-screen={screen} role="img" aria-label={label}>
			<nav>
				<header hidden={platform === Platform.desktop}>Telegram</header>
				<ul>
					<ChatRow name="Design team" message="Anna: the new icons are in" time="14:02" unread={3} selected={false} />
					<ChatRow name="Mark" message="See you at six" time="13:40" unread={0} selected={platform === Platform.desktop} />
					<ChatRow name="Family" message="Photo" time="12:15" unread={1} selected={false} />
					<ChatRow name="Saved messages" message="theme.attheme" time="Mon" unread={0} selected={false} />
				</ul>
			</nav>
			<section>
				<header>Mark</header>
				<div className="talk">
					<em>Today</em>
					<p>Did you try the <u>new theme</u>? <time>13:38</time></p>
					<p className="out">Yes, it looks the same on my PC <time>13:39</time></p>
					<p>See you at six <time>13:40</time></p>
					<ul className="popup">
						<li><span className="icon" data-icon="reply"></span>Reply</li>
						<li><span className="icon" data-icon="copy"></span>Copy</li>
						<li className="danger"><span className="icon" data-icon="trash"></span>Delete</li>
					</ul>
				</div>
				<footer>
					<span>Message</span>
					<span className="icon" data-icon="send"></span>
				</footer>
			</section>
			<article>
				<header>Settings</header>
				<h4>Notifications</h4>
				<ul>
					<OptionRow icon="bell" name="Sounds" checked={true} />
					<OptionRow icon="lock" name="Passcode" checked={false} />
					<OptionRow icon="comments" name="Previews" checked={true} />
				</ul>
			</article>
			<aside>
				<span className="icon" data-icon="gear"></span>
				<ul className="popup">
					<li>Save as</li>
					<li>Copy photo</li>
					<li>Show in chat</li>
				</ul>
			</aside>
		</div>
	);
}
//#endregion
