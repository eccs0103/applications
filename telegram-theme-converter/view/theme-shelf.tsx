"use strict";

import "adaptive-extender/web";
import { type ReactElement } from "react";
import { Screen } from "../models/preview.js";
import { type Sample, SampleService } from "../services/sample-service.js";
import { ThemeDrawing } from "./theme-drawing.js";

//#region Theme shelf
export interface ThemeShelfProps {
	samples: readonly Sample[];
	onChoose: (file: File) => void;
}

export function ThemeShelf({ samples, onChoose }: ThemeShelfProps): ReactElement {
	return (
		<section id="shelf" aria-labelledby="shelf-name">
			<h2 id="shelf-name" className="font-larger-1">Try one</h2>
			<ul>
				{SampleService.titles.map((title, index) => {
					const sample = samples.at(index);
					return (
						<li key={title}>
							<button type="button" className="rounded flex column with-gap small-gap" disabled={sample === undefined} onClick={() => sample !== undefined && onChoose(sample.file)}>
								{sample === undefined ? <span className="drawing layer rounded"></span> : <ThemeDrawing preview={sample.conversion.source} screen={Screen.chat} chosen={null} label={title} />}
								<b>{title}</b>
							</button>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
//#endregion
