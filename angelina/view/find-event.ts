"use strict";

import "adaptive-extender/web";
import { type Find } from "../models/progress.js";

//#region Find event
export class FindEvent extends Event {
	#find: Find;

	constructor(find: Find) {
		super("find");
		this.#find = find;
	}

	get find(): Find {
		return this.#find;
	}
}
//#endregion
