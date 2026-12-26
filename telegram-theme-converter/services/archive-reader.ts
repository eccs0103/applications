"use strict";

import "adaptive-extender/core";
import { type Codec } from "./codec.js";

//#region Archive reader
export class ArchiveReader {
	static #localSignature: number = 0x04034b50;
	static #centralSignature: number = 0x02014b50;
	static #endSignature: number = 0x06054b50;
	static #endLength: number = 22;

	static async #decodeEntry(method: number, raw: Readonly<Uint8Array>, name: string, codec: Codec): Promise<Uint8Array> {
		if (method === 0) return new Uint8Array(raw);
		if (method === 8) return codec.inflate(raw);
		throw new TypeError(`Unsupported compression method ${method} for entry '${name}'`);
	}

	static #findEnd(bytes: Readonly<Uint8Array>): number {
		const endLength = ArchiveReader.#endLength;
		const endSignature = ArchiveReader.#endSignature;
		for (let index = bytes.length - endLength; index >= 0; index--) {
			const view = new DataView(bytes.buffer, bytes.byteOffset + index, endLength);
			if (view.getUint32(0, true) === endSignature) return index;
		}
		throw new SyntaxError("End of central directory record not found");
	}

	static matches(bytes: Readonly<Uint8Array>): boolean {
		if (bytes.length < ArchiveReader.#endLength) return false;
		return new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true) === ArchiveReader.#localSignature;
	}

	static async read(bytes: Readonly<Uint8Array>, codec: Codec): Promise<Map<string, Uint8Array>> {
		const eocdOffset = ArchiveReader.#findEnd(bytes);
		const eocd = new DataView(bytes.buffer, bytes.byteOffset + eocdOffset, ArchiveReader.#endLength);
		const entryCount = eocd.getUint16(10, true);
		const centralDirectoryOffset = eocd.getUint32(16, true);

		const entries = new Map<string, Uint8Array>();
		let cursor = centralDirectoryOffset;
		for (let index = 0; index < entryCount; index++) {
			const header = new DataView(bytes.buffer, bytes.byteOffset + cursor, 46);
			if (header.getUint32(0, true) !== ArchiveReader.#centralSignature) throw new SyntaxError(`Invalid central directory header at offset ${cursor}`);

			const method = header.getUint16(10, true);
			const size = header.getUint32(20, true);
			const nameLength = header.getUint16(28, true);
			const extraLength = header.getUint16(30, true);
			const commentLength = header.getUint16(32, true);
			const localHeaderOffset = header.getUint32(42, true);
			const name = codec.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));

			const localHeader = new DataView(bytes.buffer, bytes.byteOffset + localHeaderOffset, 30);
			if (localHeader.getUint32(0, true) !== ArchiveReader.#localSignature) throw new SyntaxError(`Invalid local file header for entry '${name}'`);
			const localNameLength = localHeader.getUint16(26, true);
			const localExtraLength = localHeader.getUint16(28, true);
			const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
			const raw = bytes.subarray(dataStart, dataStart + size);

			entries.set(name, await ArchiveReader.#decodeEntry(method, raw, name, codec));

			cursor += 46 + nameLength + extraLength + commentLength;
		}
		return entries;
	}

	static find(entries: ReadonlyMap<string, Uint8Array>, candidates: readonly string[]): [string, Uint8Array] | null {
		for (const candidate of candidates) {
			for (const [name, content] of entries) {
				if (name.toLowerCase() === candidate.toLowerCase()) return [name, content];
			}
		}
		return null;
	}
}
//#endregion
