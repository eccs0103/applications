"use strict";

import "adaptive-extender/web";
import { type ReactElement, useState } from "react";
import { type Conversion } from "../models/conversion.js";
import { type Swatch } from "../models/swatch.js";
import { ColorMap } from "./color-map.js";
import { PreviewPair } from "./preview-pair.js";

//#region Result panel
export interface ResultPanelProps {
	conversion: Conversion;
}

export function ResultPanel({ conversion }: ResultPanelProps): ReactElement {
	const { file, source, result, note, swatches } = conversion;
	const [chosen, setChosen] = useState<Swatch | null>(null);
	const drawn = swatches.find(({ target }) => result.spots(target).includes("--color-out")) ?? swatches[0];
	const swatch = chosen !== null && swatches.includes(chosen) ? chosen : drawn;
	return (
		<section id="result" className="layer rounded with-padding large-padding flex column with-gap" aria-labelledby="result-name">
			<h2 id="result-name" className="font-larger-4">{file.name}</h2>
			<PreviewPair source={source} result={result} swatch={swatch} />
			<p className="font-smaller-1" hidden={note === null}>{note}</p>
			<ColorMap conversion={conversion} swatch={swatch} onChoose={setChosen} />
			<button id="download" type="button" className="rounded highlight-background with-padding flex center with-gap" onClick={() => file.download()}>
				<span className="icon in-line"></span>
				<span>Download for {result.platform}</span>
			</button>
		</section>
	);
}
//#endregion
