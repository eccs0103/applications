"use strict";

import "adaptive-extender/core";

//#region Refusal
export class Refusal extends Error {
	constructor(message: string, options: ErrorOptions = {}) {
		super(message, options);
		this.name = "Refusal";
	}
}
//#endregion
