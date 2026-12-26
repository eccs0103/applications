"use strict";

import "adaptive-extender/web";
import { type ReactElement } from "react";
import { type Conversion } from "../models/conversion.js";
import { KeyOutcome } from "../models/report.js";
import { PreviewPair } from "./preview-pair.js";

//#region Result panel
export interface ResultPanelProps {
	conversion: Conversion;
}

interface NamesListProps {
	title: string;
	names: readonly string[];
}

function NamesList({ title, names }: NamesListProps): ReactElement {
	return (
		<details>
			<summary className="with-block-padding">{title} <b>{names.length}</b></summary>
			<p hidden={names.length > 0}>Nothing here.</p>
			<ul className="names" hidden={names.length === 0}>
				{names.map(name => <li key={name}>{name}</li>)}
			</ul>
		</details>
	);
}

export function ResultPanel({ conversion }: ResultPanelProps): ReactElement {
	const { file, source, result, note, summary } = conversion;
	return (
		<section id="result" className="layer rounded with-padding large-padding flex column with-gap" aria-labelledby="result-name">
			<h2 id="result-name" className="font-larger-4">{file.name}</h2>
			<PreviewPair source={source} result={result} />
			<p className="font-smaller-1">Drawn in the theme's real colours, not a screenshot. <span hidden={note === null}>{note}</span></p>
			<div id="report">
				<p>{summary}</p>
				{Object.values(KeyOutcome).map(outcome => <NamesList key={outcome} title={conversion.title(outcome)} names={conversion.names(outcome)} />)}
			</div>
			<button id="download" type="button" className="rounded highlight-background with-padding flex center with-gap" onClick={() => file.download()}>
				<span className="icon in-line"></span>
				<span>Download for {result.platform}</span>
			</button>
		</section>
	);
}
//#endregion
