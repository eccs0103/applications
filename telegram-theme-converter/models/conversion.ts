"use strict";

import "adaptive-extender/worker";
import { type Preview } from "./preview.js";
import { KeyOutcome } from "./report.js";
import { type Swatch } from "./swatch.js";

//#region Conversion
export class Conversion {
	#file: File;
	#swatches: readonly Swatch[];
	#source: Preview;
	#result: Preview;
	#note: string | null;

	constructor(file: File, swatches: readonly Swatch[], source: Preview, result: Preview, note: string | null) {
		this.#file = file;
		this.#swatches = swatches;
		this.#source = source;
		this.#result = result;
		this.#note = note;
	}

	get file(): File { return this.#file; }
	get swatches(): readonly Swatch[] { return this.#swatches; }
	get source(): Preview { return this.#source; }
	get result(): Preview { return this.#result; }
	get note(): string | null { return this.#note; }

	get direction(): string {
		return `${this.#source.platform} → ${this.#result.platform}`;
	}

	title(outcome: KeyOutcome): string {
		switch (outcome) {
		case KeyOutcome.copied: return "Moved";
		case KeyOutcome.defaulted: return `${this.#result.platform}'s own`;
		case KeyOutcome.dropped: return `${this.#source.platform} only`;
		default: throw new TypeError(`Invalid '${outcome}' outcome`);
		}
	}

	count(outcome: KeyOutcome): number {
		return this.#swatches.filter(swatch => swatch.outcome === outcome).length;
	}
}
//#endregion
