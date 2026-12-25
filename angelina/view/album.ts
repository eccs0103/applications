"use strict";

import "adaptive-extender/web";
import { Find, Progress, type Outfit } from "../models/progress.js";
import { Grade, Trophy } from "../models/trophy.js";
import { Tone, type Sound } from "./sound.js";

//#region Page
class Page {
	#find: Find;
	#outfit: Outfit | null;
	#liPage: HTMLLIElement;
	#strongTitle: HTMLElement;
	#spanText: HTMLSpanElement;
	#buttonWear: HTMLButtonElement;

	constructor(liPage: HTMLLIElement, find: Find) {
		this.#find = find;
		this.#outfit = Progress.gift(find);
		this.#liPage = liPage;
		this.#strongTitle = liPage.getElement(HTMLElement, "strong");
		this.#spanText = liPage.getElement(HTMLSpanElement, "span");
		this.#buttonWear = liPage.getElement(HTMLButtonElement, "button.wear");
	}

	get find(): Find {
		return this.#find;
	}

	get outfit(): Outfit | null {
		return this.#outfit;
	}

	print(progress: Progress): void {
		const find = this.#find;
		const grade = Trophy.grade(find);
		const trophy = Trophy.of(find);
		const { title, comment, hint } = trophy;
		const found = progress.finds.has(find);
		const { classList } = this.#liPage;
		classList.toggle("found", found);
		classList.toggle(grade, found);
		this.#strongTitle.textContent = found ? title : `A ${grade} secret`;
		this.#spanText.textContent = found ? comment : hint;
		const outfit = this.#outfit;
		const worn = progress.outfit === outfit;
		const buttonWear = this.#buttonWear;
		buttonWear.hidden = !found || outfit === null;
		buttonWear.textContent = worn ? "Wearing it" : "Wear it";
		buttonWear.ariaPressed = String(worn);
	}

	choose(chosen: boolean): void {
		const liPage = this.#liPage;
		liPage.classList.toggle("chosen", chosen);
		if (chosen) liPage.scrollIntoView({ behavior: "instant", block: "center" });
	}
}
//#endregion

//#region Album
interface AlbumEventMap {
	"change": Event;
}

export class Album extends EventTarget {
	#pages: readonly Page[];

	constructor(dialogAlbum: HTMLDialogElement, progress: Progress, sound: Sound) {
		super();
		sound.muted = progress.muted;
		const olPages = dialogAlbum.getElement(HTMLOListElement, "ol");
		const templatePage = olPages.getElement(HTMLTemplateElement, "template");
		this.#pages = Object.values(Find).map((find, index) => {
			const liPage = document.importNode(templatePage.content, true).getElement(HTMLLIElement, "li");
			liPage.style.setProperty("--order", String(index % 12));
			olPages.append(liPage);
			const page = new Page(liPage, find);
			liPage.getElement(HTMLButtonElement, "button.wear").addEventListener("click", (event) => {
				const { outfit } = page;
				if (outfit === null || outfit === progress.outfit) return;
				progress.outfit = outfit;
				sound.play(Tone.cloth);
				this.#print(dialogAlbum, progress);
				this.dispatchEvent(new Event("change"));
			});
			return page;
		});
		const inputSound = dialogAlbum.getElement(HTMLInputElement, "input#album-sound");
		const inputWind = dialogAlbum.getElement(HTMLInputElement, "input#album-wind");
		const inputMusic = dialogAlbum.getElement(HTMLInputElement, "input#album-music");
		inputSound.addEventListener("change", (event) => {
			const muted = !inputSound.checked;
			progress.muted = muted;
			sound.muted = muted;
			inputWind.disabled = muted;
			inputMusic.disabled = muted;
			sound.play(Tone.sparkle);
			this.dispatchEvent(new Event("change"));
		});
		inputWind.addEventListener("change", (event) => {
			progress.wind = inputWind.checked;
			this.dispatchEvent(new Event("change"));
		});
		inputMusic.addEventListener("change", (event) => {
			progress.music = inputMusic.checked;
			this.dispatchEvent(new Event("change"));
		});
		dialogAlbum.getElement(HTMLButtonElement, "button.close").addEventListener("click", event => dialogAlbum.close());
		this.addEventListener("open", (event) => {
			const { muted } = progress;
			inputSound.checked = !muted;
			inputWind.checked = progress.wind;
			inputMusic.checked = progress.music;
			inputWind.disabled = muted;
			inputMusic.disabled = muted;
			this.#print(dialogAlbum, progress);
			if (!dialogAlbum.open) dialogAlbum.showModal();
			sound.play(Tone.cloth);
		});
	}

	addEventListener<K extends keyof AlbumEventMap>(type: K, listener: (this: Album, event: AlbumEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	open(): void;
	open(find: Find): void;
	open(find: Find | null = null): void {
		this.dispatchEvent(new Event("open"));
		for (const page of this.#pages) page.choose(page.find === find);
	}

	#print(dialogAlbum: HTMLDialogElement, progress: Progress): void {
		const { finds } = progress;
		for (const page of this.#pages) page.print(progress);
		const all = Object.values(Find);
		dialogAlbum.getElement(HTMLOutputElement, "output").textContent = `${finds.size} / ${all.length}`;
		for (const grade of Object.values(Grade)) {
			const same = all.filter(find => Trophy.grade(find) === grade);
			const count = same.filter(find => finds.has(find)).length;
			dialogAlbum.getElement(HTMLSpanElement, `header li.${grade} span`).textContent = `${count} / ${same.length}`;
		}
	}
}
//#endregion
