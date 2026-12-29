"use strict";

import "adaptive-extender/web";
import { type PortableCell } from "adaptive-extender/web";
import { Find, Progress } from "../models/progress.js";
import { Album } from "./album.js";
import { Autoplay } from "./autoplay.js";
import { FightGame } from "./fight-game.js";
import { FindEvent } from "./find-event.js";
import { Garland } from "./garland.js";
import { Answer, Invitation } from "./invitation.js";
import { MergeGame } from "./merge-game.js";
import { Review } from "./review.js";
import { Scene } from "./scene.js";
import { Sound } from "./sound.js";
import { Toaster } from "./toaster.js";

//#region Winter yard
enum Audience {
	developers = "developers",
	preview = "preview",
}

export class WinterYard {
	#cell: PortableCell<typeof Progress> = localStorage.openPortableCell("Winter yard\\Progress", Progress, new Progress());
	#staged: boolean;
	#content: Progress;
	#sound: Sound = new Sound();
	#scene: Scene;
	#garland: Garland;
	#toaster: Toaster;
	#ended: boolean = false;

	constructor(body: HTMLElement, audience: string | null) {
		const cell = this.#cell;
		const sound = this.#sound;
		const staged = this.#staged = audience === Audience.preview;
		const content = this.#content = staged ? new Progress() : cell.content;
		const scene = this.#scene = new Scene(body, sound, content);
		const garland = this.#garland = new Garland(body.getElement(HTMLButtonElement, "button#garland"));
		const toaster = this.#toaster = new Toaster(body.getElement(HTMLElement, "div#toasts"), garland, sound);
		const dialogAlbum = body.getElement(HTMLDialogElement, "dialog#album");
		const album = new Album(dialogAlbum, content, sound);
		const dialogMerge = body.getElement(HTMLDialogElement, "dialog#merge");
		const merge = new MergeGame(dialogMerge, sound, content);
		const dialogFight = body.getElement(HTMLDialogElement, "dialog#fight");
		const fight = new FightGame(dialogFight, scene.girl, sound);
		garland.restore(content);
		this.#refresh();

		scene.addEventListener("find", event => this.#discover(event));
		scene.addEventListener("dress", (event) => {
			scene.girl.twirl();
			content.dress();
			this.#refresh();
			this.#discover(new FindEvent(Find.twirl));
		});
		scene.addEventListener("merge", (event) => {
			scene.paused = true;
			merge.open();
		});
		merge.addEventListener("find", event => this.#discover(event));
		merge.addEventListener("toys", event => this.#refresh());
		dialogMerge.addEventListener("close", (event) => {
			scene.paused = false;
			scene.close();
			this.#finish(body);
		});
		scene.addEventListener("fight", (event) => {
			scene.paused = true;
			fight.open();
		});
		fight.addEventListener("find", event => this.#discover(event));
		dialogFight.addEventListener("close", (event) => {
			scene.paused = false;
			this.#finish(body);
		});
		garland.addEventListener("open", event => album.open());
		toaster.addEventListener("rest", event => this.#finish(body));
		dialogAlbum.addEventListener("close", event => this.#finish(body));
		toaster.addEventListener("find", event => album.open(event.find));
		album.addEventListener("change", event => this.#refresh());
		if (staged) {
			const autoplay = new Autoplay(body.getElement(HTMLDivElement, "div#autoplay"), content, merge);
			autoplay.addEventListener("start", event => void scene.welcome());
			autoplay.addEventListener("leave", event => WinterYard.#visit(Audience.developers));
			return;
		}
		void this.#invite(body);

		if (audience !== Audience.developers) return;
		const review = new Review(body.getElement(HTMLElement, "section#review"), content);
		review.addEventListener("change", (event) => {
			garland.restore(content);
			this.#refresh();
		});
		review.addEventListener("watch", event => WinterYard.#visit(Audience.preview));
		review.addEventListener("restart", (event) => {
			cell.reset();
			location.reload();
		});
	}

	static #visit(audience: Audience): void {
		location.search = `?for=${audience}`;
	}

	#refresh(): void {
		const content = this.#content;
		const sound = this.#sound;
		sound.muted = content.muted;
		const { ambience } = sound;
		ambience.wind = content.wind;
		ambience.music = content.music;
		this.#scene.refresh();
		if (!this.#staged) this.#cell.content = content;
	}

	#finish(body: HTMLElement): void {
		if (!this.#ended || this.#toaster.busy || body.querySelector("dialog:modal") !== null) return;
		this.#ended = false;
		void this.#scene.celebrate();
		void this.#garland.finale();
	}

	#discover({ find }: FindEvent): void {
		const finds = this.#content.discover(find);
		if (finds.length === 0) return;
		const toaster = this.#toaster;
		for (const find of finds) toaster.show(find);
		this.#scene.girl.cheer();
		this.#refresh();
		this.#ended ||= finds.includes(Find.ending);
	}

	async #invite(body: HTMLElement): Promise<void> {
		const content = this.#content;
		if (Invitation.possible && !content.windowed) {
			content.windowed = await Invitation.ask(body.getElement(HTMLDialogElement, "dialog#invitation")) === Answer.refuse;
			this.#refresh();
		}
		await this.#scene.welcome();
	}
}
//#endregion
