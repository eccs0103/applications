"use strict";

import "adaptive-extender/core";
import { BytesTool } from "./bytes.js";
import { type Codec } from "./codec.js";

//#region Picture writer
export class PictureWriter {
	static #signature: Uint8Array = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	static #zlibHeader: Uint8Array = new Uint8Array([0x78, 0x9c]);

	static #number(value: number): Uint8Array {
		const view = new DataView(new ArrayBuffer(4));
		view.setUint32(0, value);
		return new Uint8Array(view.buffer);
	}

	static #chunk(type: string, content: Uint8Array, codec: Codec): Uint8Array {
		const body = BytesTool.concat([codec.encode(type), content]);
		return BytesTool.concat([PictureWriter.#number(content.length), body, PictureWriter.#number(BytesTool.crc32(body))]);
	}

	static #header(side: number): Uint8Array {
		return BytesTool.concat([PictureWriter.#number(side), PictureWriter.#number(side), new Uint8Array([8, 2, 0, 0, 0])]);
	}

	static async #compress(rows: Uint8Array, codec: Codec): Promise<Uint8Array> {
		return BytesTool.concat([PictureWriter.#zlibHeader, await codec.deflate(rows), PictureWriter.#number(BytesTool.adler32(rows))]);
	}

	static async write(rows: Uint8Array, side: number, codec: Codec): Promise<Uint8Array> {
		return BytesTool.concat([
			PictureWriter.#signature,
			PictureWriter.#chunk("IHDR", PictureWriter.#header(side), codec),
			PictureWriter.#chunk("IDAT", await PictureWriter.#compress(rows, codec), codec),
			PictureWriter.#chunk("IEND", new Uint8Array(0), codec),
		]);
	}
}
//#endregion
