"use strict";

import "adaptive-extender/core";
import { Field, Model, Nullable } from "adaptive-extender/core";

//#region Rule
export class Rule extends Model {
	@Field(String, { name: "target" })
	target: string;

	@Field(Nullable.Of(String), { name: "source" })
	source: string | null = null;

	@Field(Nullable.Of(String), { name: "color" })
	color: string | null = null;
}
//#endregion
