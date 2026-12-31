"use strict";

import "adaptive-extender/web";
import { type ReactElement, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Platform, type Preview, Screen } from "../models/preview.js";
import { Slides } from "./slides.js";
import { ThemeDrawing } from "./theme-drawing.js";

//#region Preview pair
export interface PreviewPairProps {
	source: Preview;
	result: Preview;
}

interface PreviewFigureProps {
	preview: Preview;
	screen: Screen;
	title: string;
}

function PreviewFigure({ preview, screen, title }: PreviewFigureProps): ReactElement {
	const { platform, application } = preview;
	return (
		<figure className="flex column with-gap small-gap" data-platform={platform}>
			<ThemeDrawing preview={preview} screen={screen} label={`${title}: ${screen} in ${application}`} />
			<figcaption className="font-smaller-1"><b>{title}</b>, {platform}</figcaption>
		</figure>
	);
}

export function PreviewPair({ source, result }: PreviewPairProps): ReactElement {
	const [screen, setScreen] = useState<Screen>(Screen.chat);
	const [current, setCurrent] = useState<number>(0);
	const [scrollable, setScrollable] = useState<boolean>(false);
	const refPreviews: RefObject<HTMLDivElement | null> = useRef(null);
	const refSlides: RefObject<Slides | null> = useRef(null);
	const mobile = source.platform === Platform.android ? source : result;

	useLayoutEffect(() => {
		const divPreviews = refPreviews.current;
		if (divPreviews === null) return;
		const slides = new Slides(divPreviews, (index, overflowing) => {
			setCurrent(index);
			setScrollable(overflowing);
		});
		refSlides.current = slides;
		return slides.dispose.bind(slides);
	}, []);

	const show = (index: number): void => refSlides.current?.show(index);

	return (
		<>
			<div id="previews" ref={refPreviews} className="flex with-gap large-gap" role="group" aria-label="Previews">
				<PreviewFigure preview={source} screen={screen} title="Your theme" />
				<PreviewFigure preview={result} screen={screen} title="Converted" />
			</div>
			<div id="switch" className="depth rounded" role="group" aria-label="Preview to show" hidden={!scrollable}>
				<button type="button" className="rounded with-padding" aria-pressed={current === 0} onClick={() => show(0)}>Your theme</button>
				<button type="button" className="rounded with-padding" aria-pressed={current === 1} onClick={() => show(1)}>Converted</button>
			</div>
			<div id="screens" role="group" aria-label="Screen to show">
				{Object.values(Screen).map(name => (
					<button key={name} type="button" className="rounded" aria-pressed={name === screen} onClick={() => setScreen(name)}>
						<ThemeDrawing preview={mobile} screen={name} label={name} />
						<span className="font-smaller-1">{name}</span>
					</button>
				))}
			</div>
		</>
	);
}
//#endregion
