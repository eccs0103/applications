"use strict";

import "adaptive-extender/web";
import { type URI } from "adaptive-extender/web";
import { type Bridge } from "./bridge.js";

//#region Client bridge
export class ClientBridge implements Bridge {
	async read(path: Readonly<URI>): Promise<string | null> {
		const response = await fetch(path.href);
		if (response.status === 404) return null;
		const content = await response.ensure().text();
		return content;
	}

	async write(path: Readonly<URI>, content: string): Promise<void> {
		void path, content;
		throw new TypeError("Write operation is restricted in Web context");
	}
}
//#endregion
