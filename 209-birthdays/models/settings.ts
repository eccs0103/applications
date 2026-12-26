"use strict";

import "adaptive-extender/core";
import { Field, Model } from "adaptive-extender/core";

//#region Settings
export interface SettingsScheme {
	selection: number;
}

export class Settings extends Model {
	@Field(Number, { name: "selection" })
	selection: number;

	constructor() {
		super();
		this.selection = 0;
	}
}
//#endregion
