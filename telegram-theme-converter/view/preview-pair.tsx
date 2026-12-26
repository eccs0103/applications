"use strict";

import "adaptive-extender/web";
import { type ReactElement, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { type Preview } from "../models/preview.js";
import { Slides } from "./slides.js";
import { ThemePreview } from "./theme-preview.js";

//#region Preview pair
export interface PreviewPairProps {
	source: Preview;
	result: Preview;
}

export function PreviewPair({ source, result }: PreviewPairProps): ReactElement {
	const [current, setCurrent] = useState<number>(0);
	const [scrollable, setScrollable] = useState<boolean>(false);
	const refPreviews: RefObject<HTMLDivElement | null> = useRef(null);
	const refSlides: RefObject<Slides | null> = useRef(null);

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
				<ThemePreview preview={source} title="Your theme" />
				<ThemePreview preview={result} title="Converted" />
			</div>
			<div id="switch" className="depth rounded" role="group" aria-label="Preview to show" hidden={!scrollable}>
				<button type="button" className="rounded with-padding" aria-pressed={current === 0} onClick={() => show(0)}>Your theme</button>
				<button type="button" className="rounded with-padding" aria-pressed={current === 1} onClick={() => show(1)}>Converted</button>
			</div>
		</>
	);
}
//#endregion
