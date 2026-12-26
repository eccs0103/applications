"use strict";

import "adaptive-extender/web";
import { type ReactElement, type RefObject, useLayoutEffect, useRef } from "react";
import { Platform, type Preview } from "../models/preview.js";

//#region Theme preview
export interface ThemePreviewProps {
	preview: Preview;
	title: string;
}

interface ChatRowProps {
	name: string;
	message: string;
	time: string;
	unread: number;
	selected: boolean;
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

export function ThemePreview({ preview, title }: ThemePreviewProps): ReactElement {
	const { platform, application } = preview;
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
		<figure className="flex column with-gap small-gap">
			<div ref={refDrawing} className="drawing rounded" data-platform={platform} role="img" aria-label={`${title}: sample chats in ${application}`}>
				<section>
					<header hidden={platform === Platform.desktop}>Telegram</header>
					<ul>
						<ChatRow name="Design team" message="Anna: the new icons are in" time="14:02" unread={3} selected={false} />
						<ChatRow name="Mark" message="See you at six" time="13:40" unread={0} selected={true} />
						<ChatRow name="Family" message="Photo" time="12:15" unread={1} selected={false} />
						<ChatRow name="Saved messages" message="theme.attheme" time="Mon" unread={0} selected={false} />
					</ul>
				</section>
				<section>
					<header>Mark</header>
					<div className="talk">
						<em>Today</em>
						<p>Did you try the new theme? <time>13:38</time></p>
						<p className="out">Yes, it looks the same on my PC <time>13:39</time></p>
						<p>See you at six <time>13:40</time></p>
					</div>
					<footer>
						<span>Message</span>
						<span className="icon"></span>
					</footer>
				</section>
			</div>
			<figcaption className="font-smaller-1"><b>{title}</b>, {application}</figcaption>
		</figure>
	);
}
//#endregion
