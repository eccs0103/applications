"use strict";

import "adaptive-extender/web";
import { Outline, type Bend } from "../models/outline.js";

//#region Warp
export class Warp {
	#outlines: Map<SVGPathElement, Outline> = new Map();

	constructor(paths: Iterable<SVGPathElement>) {
		for (const path of paths) {
			const text = path.getAttribute("d");
			if (text === null) throw new ReferenceError("A path without an outline can not bend");
			this.#outlines.set(path, new Outline(text));
		}
	}

	bend(bend: Bend): void {
		for (const [path, outline] of this.#outlines) path.setAttribute("d", outline.bend(bend));
	}
}
//#endregion
