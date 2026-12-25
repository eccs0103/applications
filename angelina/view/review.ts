"use strict";

import "adaptive-extender/web";
import { Find, type Progress } from "../models/progress.js";

//#region Review
export class Review extends EventTarget {
	constructor(sectionReview: HTMLElement, progress: Progress) {
		super();
		sectionReview.hidden = false;
		const inputLips = sectionReview.getElement(HTMLInputElement, "input#lips");
		inputLips.checked = progress.fullLips;
		inputLips.addEventListener("change", (event) => {
			progress.fullLips = inputLips.checked;
			this.dispatchEvent(new Event("change"));
		});
		sectionReview.getElement(HTMLButtonElement, "button#outfit").addEventListener("click", (event) => {
			progress.dress();
			this.dispatchEvent(new Event("change"));
		});
		sectionReview.getElement(HTMLButtonElement, "button#everything").addEventListener("click", (event) => {
			for (const find of Object.values(Find)) progress.discover(find);
			this.dispatchEvent(new Event("change"));
		});
		sectionReview.getElement(HTMLButtonElement, "button#watch").addEventListener("click", event => this.dispatchEvent(new Event("watch")));
		sectionReview.getElement(HTMLButtonElement, "button#restart").addEventListener("click", event => this.dispatchEvent(new Event("restart")));
	}
}
//#endregion
