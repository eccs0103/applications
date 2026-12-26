"use strict";

import "adaptive-extender/web";

//#region Timer
interface TimerEventMap {
	"trigger": Event;
}

export class Timer extends EventTarget {
	#timeout: number | null = null;

	addEventListener<K extends keyof TimerEventMap>(type: K, listener: (this: Timer, event: TimerEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		return super.addEventListener(type, listener, options);
	}

	removeEventListener<K extends keyof TimerEventMap>(type: K, listener: (this: Timer, event: TimerEventMap[K]) => any, options?: boolean | EventListenerOptions): void;
	removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
	removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | EventListenerOptions = false): void {
		return super.removeEventListener(type, listener, options);
	}

	setTimeout(milliseconds: number): void {
		const timeout = this.#timeout;
		if (timeout !== null) clearTimeout(timeout);
		this.#timeout = null;
		if (milliseconds <= 0) return;
		this.#timeout = setTimeout(() => this.dispatchEvent(new Event("trigger")), milliseconds);
	}
}
//#endregion
