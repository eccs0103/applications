"use strict";

import "adaptive-extender/web";

//#region Slides
export interface SlidesListener {
	(current: number, scrollable: boolean): void;
}

export class Slides {
	static #thresholds: number[] = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.99, 1];

	#container: HTMLElement;
	#ratios: Map<Element, number> = new Map();
	#observer: IntersectionObserver;

	constructor(container: HTMLElement, listener: SlidesListener) {
		this.#container = container;
		const observer = new IntersectionObserver(entries => this.#measure(entries, listener), { root: container, threshold: Slides.#thresholds });
		for (const child of container.children) observer.observe(child);
		this.#observer = observer;
		listener(0, this.#scrollable);
	}

	get #scrollable(): boolean {
		const { scrollWidth, clientWidth } = this.#container;
		return scrollWidth > clientWidth;
	}

	#measure(entries: Iterable<IntersectionObserverEntry>, listener: SlidesListener): void {
		const ratios = this.#ratios;
		for (const { target, intersectionRatio } of entries) ratios.set(target, intersectionRatio);
		const shares = Array.from(ratios.values());
		listener(shares.indexOf(Math.max(...shares)), this.#scrollable);
	}

	show(index: number): void {
		const container = this.#container;
		const { children } = container;
		const [first] = children;
		const target = children.item(index);
		if (target === null) throw new RangeError(`Slide ${index} is out of range [0 - ${children.length})`);
		container.scrollTo({ left: target.getBoundingClientRect().left - first.getBoundingClientRect().left });
	}

	dispose(): void {
		this.#observer.disconnect();
	}
}
//#endregion
