"use strict";

import "adaptive-extender/web";
import { type Progress } from "../models/progress.js";

//#region Garland
export class Garland {
	#svgGarland: SVGSVGElement;

	constructor(svgGarland: SVGSVGElement) {
		this.#svgGarland = svgGarland;
	}

	light(progress: Progress): void {
		const { finds } = progress;
		const lit: ReadonlySet<string> = finds;
		for (const gBulb of this.#svgGarland.getElements(SVGGElement, "g[data-find]")) {
			const { classList, dataset } = gBulb;
			classList.toggle("lit", lit.has(dataset.find ?? String.empty));
		}
	}
}
//#endregion
