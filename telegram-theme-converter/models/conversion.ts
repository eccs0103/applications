"use strict";

import "adaptive-extender/worker";
import { type Preview } from "./preview.js";
import { KeyOutcome, type Report } from "./report.js";

//#region Conversion
export class Conversion {
	#file: File;
	#report: Report;
	#source: Preview;
	#result: Preview;
	#note: string | null;

	constructor(file: File, report: Report, source: Preview, result: Preview, note: string | null) {
		this.#file = file;
		this.#report = report;
		this.#source = source;
		this.#result = result;
		this.#note = note;
	}

	get file(): File { return this.#file; }
	get source(): Preview { return this.#source; }
	get result(): Preview { return this.#result; }
	get note(): string | null { return this.#note; }

	get direction(): string {
		return `${this.#source.platform} → ${this.#result.platform}`;
	}

	get summary(): string {
		const report = this.#report;
		const { platform, application } = this.#result;
		const copied = report.countBy(KeyOutcome.copied);
		const defaulted = report.countBy(KeyOutcome.defaulted);
		const moved = `${copied} ${copied === 1 ? "colour" : "colours"} moved to the ${platform} theme.`;
		if (defaulted === 0) return moved;
		return `${moved} ${application} fills ${defaulted} more with its own.`;
	}

	title(outcome: KeyOutcome): string {
		switch (outcome) {
		case KeyOutcome.copied: return "Moved";
		case KeyOutcome.defaulted: return `Left to ${this.#result.application}`;
		case KeyOutcome.dropped: return `Only ${this.#source.platform} has these`;
		default: throw new TypeError(`Invalid '${outcome}' outcome`);
		}
	}

	names(outcome: KeyOutcome): string[] {
		return this.#report.keysBy(outcome);
	}
}
//#endregion
