"use strict";

import "adaptive-extender/core";

//#region Bytes tool
export class BytesTool {
	static #crcTable: Uint32Array | null = null;

	static #table(): Uint32Array {
		const crcTable = BytesTool.#crcTable;
		if (crcTable !== null) return crcTable;
		const table = new Uint32Array(256);
		for (let index = 0; index < 256; index++) {
			let value = index;
			for (let bit = 0; bit < 8; bit++) value = (value & 1) === 1 ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
			table[index] = value >>> 0;
		}
		BytesTool.#crcTable = table;
		return table;
	}

	static crc32(bytes: Readonly<Uint8Array>): number {
		const table = BytesTool.#table();
		let crc = 0xffffffff;
		for (const byte of bytes) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
		return (crc ^ 0xffffffff) >>> 0;
	}

	static adler32(bytes: Readonly<Uint8Array>): number {
		let low = 1;
		let high = 0;
		for (const byte of bytes) {
			low = (low + byte) % 65521;
			high = (high + low) % 65521;
		}
		return ((high << 16) | low) >>> 0;
	}

	static concat(pieces: readonly Uint8Array[]): Uint8Array {
		const total = pieces.reduce((sum, piece) => sum + piece.length, 0);
		const result = new Uint8Array(total);
		let cursor = 0;
		for (const piece of pieces) {
			result.set(piece, cursor);
			cursor += piece.length;
		}
		return result;
	}
}
//#endregion
