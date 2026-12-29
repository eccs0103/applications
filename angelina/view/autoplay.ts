"use strict";

import "adaptive-extender/web";
import { Find, type Progress } from "../models/progress.js";
import { Trophy } from "../models/trophy.js";
import { type MergeGame } from "./merge-game.js";

const { min, max } = Math;

//#region Errand
class Errand {
	#name: string;
	#taps: number;
	#goal: Find | null;

	constructor(name: string, taps: number);
	constructor(name: string, taps: number, goal: Find);
	constructor(name: string, taps: number, goal: Find | null = null) {
		this.#name = name;
		this.#taps = taps;
		this.#goal = goal;
	}

	get name(): string {
		return this.#name;
	}

	get taps(): number {
		return this.#taps;
	}

	get limit(): number {
		const taps = this.#taps;
		return this.#goal === null ? taps : taps + 6;
	}

	done(taps: number, finds: ReadonlySet<Find>): boolean {
		const goal = this.#goal;
		return taps >= this.#taps && (goal === null || finds.has(goal));
	}
}
//#endregion

//#region Autoplay
export class Autoplay extends EventTarget {
	static #walk: readonly Errand[] = Object.freeze([
		new Errand("hill", 1, Find.first),
		new Errand("girl", 2, Find.twirl),
		new Errand("window", 3, Find.window),
		new Errand("door", 3, Find.door),
		new Errand("roof", 2, Find.roof),
		new Errand("chimney", 2, Find.chimney),
		new Errand("bird", 3, Find.bird),
		new Errand("tree", 4, Find.lights),
		new Errand("hat", 1, Find.hat),
		new Errand("belly", 3),
		new Errand("head", 3, Find.snowman),
		new Errand("shell", 4, Find.shell),
		new Errand("rabbit", 3, Find.rabbit),
		new Errand("chapel", 1, Find.bell),
		new Errand("sky", 5, Find.star),
		new Errand("ground", 4, Find.mini),
		new Errand("lamp", 1, Find.lamp),
		new Errand("owl", 3, Find.owl),
		new Errand("moon", 4, Find.dark),
		new Errand("sky", 9, Find.constellation),
		new Errand("lamp", 1),
		new Errand("moon", 1),
		new Errand("cat", 3, Find.cat),
	]);
	#divAutoplay: HTMLDivElement;
	#divHand: HTMLDivElement;
	#olSteps: HTMLOListElement;
	#progress: Progress;
	#paused: boolean = false;
	#told: Set<Find> = new Set();

	constructor(divAutoplay: HTMLDivElement, progress: Progress, merge: MergeGame) {
		super();
		divAutoplay.hidden = false;
		this.#divAutoplay = divAutoplay;
		this.#divHand = divAutoplay.getElement(HTMLDivElement, "div#hand");
		this.#olSteps = divAutoplay.getElement(HTMLOListElement, "ol");
		this.#progress = progress;
		const buttonPlay = divAutoplay.getElement(HTMLButtonElement, "button#play");
		const buttonPause = divAutoplay.getElement(HTMLButtonElement, "button#pause");
		buttonPlay.addEventListener("click", (event) => {
			buttonPlay.hidden = true;
			buttonPause.hidden = false;
			this.dispatchEvent(new Event("start"));
			void this.#run(merge);
		});
		buttonPause.addEventListener("click", (event) => {
			const paused = !this.#paused;
			this.#paused = paused;
			buttonPause.textContent = paused ? "Go on" : "Pause";
		});
		divAutoplay.getElement(HTMLButtonElement, "button#leave").addEventListener("click", event => this.dispatchEvent(new Event("leave")));
	}

	//#region Report
	#write(text: string): HTMLLIElement {
		const olSteps = this.#olSteps;
		const liStep = document.createElement("li");
		const strongStep = document.createElement("strong");
		strongStep.textContent = text;
		liStep.append(strongStep);
		olSteps.append(liStep);
		olSteps.scrollTop = olSteps.scrollHeight;
		return liStep;
	}

	#tell(): void {
		const olSteps = this.#olSteps;
		const told = this.#told;
		for (const find of this.#progress.finds) {
			if (told.has(find)) continue;
			told.add(find);
			const { title, comment } = Trophy.of(find);
			const pTrophy = document.createElement("p");
			pTrophy.textContent = `${told.size}. ${title}: ${comment}`;
			olSteps.lastElementChild?.append(pTrophy);
			olSteps.scrollTop = olSteps.scrollHeight;
		}
	}

	#conclude(): void {
		const { finds } = this.#progress;
		const all = Object.values(Find);
		const missing = all.filter(find => !finds.has(find)).map(find => Trophy.of(find).title);
		const liEnd = this.#write(missing.length === 0 ? `Passed: ${finds.size} of ${all.length} trophies` : `Not passed, missing: ${missing.join(", ")}`);
		liEnd.classList.add(missing.length === 0 ? "mark" : "alert");
	}
	//#endregion

	//#region Hand
	async #wait(duration: number): Promise<void> {
		await Promise.asTimeout(duration);
		this.#rise();
		this.#tell();
		while (this.#paused) await Promise.asTimeout(100);
	}

	async #until(check: () => boolean, limit: number): Promise<boolean> {
		for (let time = 0; time < limit; time += 100) {
			if (check()) return true;
			await this.#wait(100);
		}
		return check();
	}

	async #read(): Promise<void> {
		await this.#until(() => document.querySelector("button.toast") === null, 30000);
	}

	#rise(): void {
		const divAutoplay = this.#divAutoplay;
		const host = document.querySelector("dialog:modal:not(#album)") ?? document.body;
		if (divAutoplay.parentElement === host) return;
		host.append(divAutoplay);
		const olSteps = this.#olSteps;
		olSteps.scrollTop = olSteps.scrollHeight;
	}

	#seek(selector: string, start: number): DOMPoint | null {
		const element = document.querySelector(selector);
		if (element === null) return null;
		const { left, right, top, bottom } = element.getBoundingClientRect();
		const x = max(0, left);
		const y = max(0, top);
		const width = min(innerWidth, right) - x;
		const height = min(innerHeight, bottom) - y;
		for (let index = start; index < start + 900; index++) {
			const point = new DOMPoint(x + width * ((0.5 + index * 0.7548) % 1), y + height * ((0.5 + index * 0.5698) % 1));
			const target = document.elementFromPoint(point.x, point.y);
			if (target?.closest("g.thing, g#girl, g[data-fur], [data-duck], button") === element) return point;
		}
		return null;
	}

	async #glide({ x, y }: DOMPoint, duration: number): Promise<void> {
		const { style } = this.#divHand;
		style.setProperty("--x", `${x}px`);
		style.setProperty("--y", `${y}px`);
		style.setProperty("--glide", `${duration}ms`);
		await this.#wait(duration + 40);
	}

	#touch({ x, y }: DOMPoint): void {
		const target = document.elementFromPoint(x, y);
		if (target === null) return;
		this.#divHand.animate([{ scale: 1 }, { scale: 0.75 }, { scale: 1 }], { duration: 240 });
		const options: PointerEventInit = { bubbles: true, cancelable: true, clientX: x, clientY: y };
		target.dispatchEvent(new PointerEvent("pointerdown", options));
		target.dispatchEvent(new PointerEvent("pointerup", options));
		target.dispatchEvent(new MouseEvent("click", options));
	}

	async #press(point: DOMPoint | null): Promise<void> {
		if (point === null) return await this.#wait(400);
		await this.#glide(point, 500);
		this.#touch(point);
	}

	async #tap(selector: string): Promise<void> {
		await this.#press(this.#seek(selector, 0));
	}
	//#endregion

	//#region Game
	async #do(errand: Errand): Promise<void> {
		const { name, limit } = errand;
		const { finds } = this.#progress;
		const title = document.querySelector(`g#${name}`)?.getAttribute("aria-label") ?? name;
		this.#write(title);
		let point: DOMPoint | null = null;
		for (let taps = 0; taps < limit && !errand.done(taps, finds); taps++) {
			if (point === null || name !== "ground") point = this.#seek(`g#${name}`, name === "sky" ? taps * 7 : 0);
			await this.#press(point);
			await this.#wait(2300);
			if (taps + 1 >= errand.taps) await this.#until(() => errand.done(taps + 1, finds), 4000);
		}
		await this.#read();
	}

	static #opened(dialog: string): boolean {
		return document.querySelector(`dialog#${dialog}:modal`) !== null;
	}

	async #enter(name: string, dialog: string): Promise<boolean> {
		const opened = Autoplay.#opened.bind(Autoplay, dialog);
		for (let taps = 0; taps < 8 && !opened(); taps++) {
			await this.#tap(`g#${name}`);
			await this.#until(opened, 3200);
		}
		return opened();
	}

	async #duel(): Promise<void> {
		this.#write("Snowball fight: win it");
		if (!await this.#enter("cat", "fight")) return;
		const { finds } = this.#progress;
		const furs = ["ginger", "grey", "black"];
		for (let count = 0; count < 200 && !finds.has(Find.duel); count++) {
			if (document.querySelector("dialog#fight.ended") !== null) break;
			const selector = count % 6 === 5 ? "g[data-bone='fort']" : `g[data-fur="${furs[count % furs.length]}"]`;
			await this.#tap(selector);
			await this.#wait(350);
		}
		await this.#retreat(Find.duel);
	}

	async #truce(): Promise<void> {
		this.#write("Snowball fight: do not throw at all");
		if (!await this.#enter("cat", "fight")) return;
		await this.#retreat(Find.truce);
	}

	async #retreat(goal: Find): Promise<void> {
		const { finds } = this.#progress;
		await this.#until(() => finds.has(goal) || document.querySelector("dialog#fight.ended") !== null, 90000);
		await this.#wait(4000);
		await this.#read();
		await this.#tap("button#retreat");
		await this.#wait(1500);
		await this.#read();
	}

	async #merge(merge: MergeGame): Promise<void> {
		this.#write("Pile of snow with a ribbon");
		if (!await this.#enter("box", "merge")) return;
		const strongCount = this.#write("Toy box").getElement(HTMLElement, "strong");
		const progress = this.#progress;
		const dialogMerge = document.body.getElement(HTMLDialogElement, "dialog#merge");
		for (let count = 1; count <= 1500 && dialogMerge.open && !progress.finds.has(Find.giant); count++) {
			await this.#until(() => merge.advice !== null, 300000);
			const { advice } = merge;
			if (advice === null) break;
			strongCount.textContent = `Toy box: ${count} toys dropped, the biggest is ${progress.toys} of 11`;
			await this.#glide(advice, 160);
			dialogMerge.dispatchEvent(new PointerEvent("pointermove", { clientX: advice.x, clientY: advice.y, pointerType: "mouse" }));
			dialogMerge.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		}
		if (!progress.finds.has(Find.giant)) this.#write("The toy box stopped before the biggest star").classList.add("alert");
		await this.#wait(5000);
		await this.#read();
		await this.#tap("dialog#merge button.close");
		await this.#wait(1500);
		await this.#read();
	}

	async #browse(): Promise<void> {
		this.#write("The album");
		await this.#tap("button#garland");
		await this.#wait(1500);
		const olPages = document.querySelector("dialog#album li.found")?.parentElement;
		for (const liPage of olPages?.children ?? []) {
			liPage.scrollIntoView({ block: "center", behavior: "smooth" });
			await this.#wait(350);
		}
		await this.#tap("dialog#album button.close");
		await this.#wait(600);
	}

	async #run(merge: MergeGame): Promise<void> {
		this.#write("The cat throws the first snowball");
		await this.#wait(5500);
		for (const errand of Autoplay.#walk) await this.#do(errand);
		await this.#duel();
		await this.#truce();
		await this.#merge(merge);
		await this.#do(new Errand("moon", 4, Find.spotlight));
		await this.#wait(9000);
		await this.#do(new Errand("moon", 1));
		await this.#browse();
		this.#conclude();
	}
	//#endregion
}
//#endregion
