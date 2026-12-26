"use strict";

import "adaptive-extender/web";
import { type Conversion } from "./conversion.js";

//#region Progress
export enum Stage {
	idle = "idle",
	working = "working",
	ready = "ready",
	refused = "refused",
	offline = "offline",
}

export class Progress {
	#stage: Stage;
	#file: File | null;
	#conversion: Conversion | null;
	#message: string | null;

	constructor(stage: Stage, file: File | null, conversion: Conversion | null, message: string | null) {
		this.#stage = stage;
		this.#file = file;
		this.#conversion = conversion;
		this.#message = message;
	}

	static idle(): Progress {
		return new Progress(Stage.idle, null, null, null);
	}

	get stage(): Stage { return this.#stage; }
	get file(): File | null { return this.#file; }
	get conversion(): Conversion | null { return this.#conversion; }
	get message(): string | null { return this.#message; }

	work(file: File): Progress {
		return new Progress(Stage.working, file, this.#conversion, `Converting “${file.name}”…`);
	}

	finish(file: File, conversion: Conversion): Progress {
		return new Progress(Stage.ready, file, conversion, `“${file.name}” is converted, ${conversion.direction}.`);
	}

	refuse(file: File, reason: string): Progress {
		const conversion = this.#conversion;
		const refusal = `“${file.name}” was not converted. ${reason}`;
		const message = conversion === null ? refusal : `${refusal} Below is still “${conversion.file.name}”.`;
		return new Progress(Stage.refused, file, conversion, message);
	}

	disconnect(): Progress {
		return new Progress(Stage.offline, this.#file, this.#conversion, "The page could not load Telegram's colour lists. Check your connection and try again.");
	}
}
//#endregion
