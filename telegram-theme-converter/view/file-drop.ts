"use strict";

import "adaptive-extender/web";

//#region File drop
export interface HoverListener {
	(hovered: boolean): void;
}

export interface FileListener {
	(file: File): void;
}

export class FileDrop {
	#controller: AbortController = new AbortController();

	constructor(onHover: HoverListener, onFile: FileListener) {
		const { signal } = this.#controller;
		window.addEventListener("dragover", event => FileDrop.#hover(event, onHover), { signal });
		window.addEventListener("dragleave", event => FileDrop.#leave(event, onHover), { signal });
		window.addEventListener("drop", event => FileDrop.#receive(event, onHover, onFile), { signal });
	}

	static #carries(event: DragEvent): boolean {
		const { dataTransfer } = event;
		return dataTransfer !== null && dataTransfer.types.includes("Files");
	}

	static #hover(event: DragEvent, onHover: HoverListener): void {
		if (!FileDrop.#carries(event)) return;
		event.preventDefault();
		onHover(true);
	}

	static #leave(event: DragEvent, onHover: HoverListener): void {
		if (event.relatedTarget !== null) return;
		onHover(false);
	}

	static #receive(event: DragEvent, onHover: HoverListener, onFile: FileListener): void {
		if (!FileDrop.#carries(event)) return;
		event.preventDefault();
		onHover(false);
		const file = event.dataTransfer?.files.item(0) ?? null;
		if (file === null) return;
		onFile(file);
	}

	dispose(): void {
		this.#controller.abort();
	}
}
//#endregion
