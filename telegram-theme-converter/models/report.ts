"use strict";

import "adaptive-extender/core";

//#region Report
export enum KeyOutcome {
	copied = "copied",
	defaulted = "defaulted",
	dropped = "dropped",
}

export class Report {
	#outcomes: Map<string, KeyOutcome> = new Map();
	#origins: Map<string, string> = new Map();

	record(key: string, outcome: KeyOutcome, origin: string | null = null): void {
		if (this.#outcomes.has(key)) throw new TypeError(`Key '${key}' already recorded in this report`);
		this.#outcomes.set(key, outcome);
		if (origin !== null) this.#origins.set(key, origin);
	}

	revise(key: string, outcome: KeyOutcome): void {
		if (!this.#outcomes.has(key)) throw new ReferenceError(`Key '${key}' is not recorded in this report`);
		this.#outcomes.set(key, outcome);
	}

	origin(key: string): string | null {
		return this.#origins.get(key) ?? null;
	}

	keysBy(outcome: KeyOutcome): string[] {
		const keys: string[] = [];
		for (const [key, recorded] of this.#outcomes) {
			if (recorded === outcome) keys.push(key);
		}
		return keys.sort();
	}

	get size(): number {
		return this.#outcomes.size;
	}
}
//#endregion
