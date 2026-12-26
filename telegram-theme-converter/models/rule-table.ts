"use strict";

import "adaptive-extender/core";
import { Field, Model } from "adaptive-extender/core";
import { Rule } from "./rule.js";

//#region Rule table
export class RuleTable extends Model {
	@Field(Array.Of(Rule), { name: "android" })
	android: Rule[] = [];

	@Field(Array.Of(Rule), { name: "desktop" })
	desktop: Rule[] = [];
}
//#endregion
