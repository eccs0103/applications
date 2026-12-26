"use strict";

import "adaptive-extender/web";
import { Controller, URI } from "adaptive-extender/web";
import { AnalyticsController } from "../../environment/controllers/analytics-controller.js";
import { Find, Progress } from "../models/progress.js";
import { Album } from "../view/album.js";
import { Autoplay } from "../view/autoplay.js";
import { FightGame } from "../view/fight-game.js";
import { FindEvent } from "../view/find-event.js";
import { Garland } from "../view/garland.js";
import { Answer, Invitation } from "../view/invitation.js";
import { MergeGame } from "../view/merge-game.js";
import { Review } from "../view/review.js";
import { Scene } from "../view/scene.js";
import { Sound } from "../view/sound.js";
import { Toaster } from "../view/toaster.js";

//#region App controller
enum Audience {
	developers = "developers",
	preview = "preview",
}

class AppController extends Controller {
	async run(): Promise<void> {
		void AnalyticsController.launch();

		const { body } = document;
		const cell = localStorage.openPortableCell("Winter yard\\Progress", Progress, new Progress());
		const audience = new URI(location.href).searchParams.get("for");
		const staged = audience === Audience.preview;
		const content = staged ? new Progress() : cell.content;
		const sound = new Sound();
		const scene = new Scene(body, sound, content);
		const garland = new Garland(body.getElement(HTMLButtonElement, "button#garland"));
		const toaster = new Toaster(body.getElement(HTMLElement, "div#toasts"), garland, sound);
		const dialogAlbum = body.getElement(HTMLDialogElement, "dialog#album");
		const album = new Album(dialogAlbum, content, sound);
		const dialogMerge = body.getElement(HTMLDialogElement, "dialog#merge");
		const merge = new MergeGame(dialogMerge, sound, content);
		const dialogFight = body.getElement(HTMLDialogElement, "dialog#fight");
		const fight = new FightGame(dialogFight, scene.girl, sound);

		const refresh = (): void => {
			sound.muted = content.muted;
			const { ambience } = sound;
			ambience.wind = content.wind;
			ambience.music = content.music;
			scene.refresh();
			if (!staged) cell.content = content;
		};
		let ended = false;
		const finish = (): void => {
			if (!ended || toaster.busy || body.querySelector("dialog:modal") !== null) return;
			ended = false;
			void scene.celebrate();
			void garland.finale();
		};
		const discover = (event: FindEvent): void => {
			const finds = content.discover(event.find);
			if (finds.length === 0) return;
			for (const find of finds) toaster.show(find);
			scene.girl.cheer();
			refresh();
			ended ||= finds.includes(Find.ending);
		};
		garland.restore(content);
		refresh();

		scene.addEventListener("find", discover);
		scene.addEventListener("dress", (event) => {
			scene.girl.twirl();
			content.dress();
			refresh();
			discover(new FindEvent(Find.twirl));
		});
		scene.addEventListener("merge", (event) => {
			scene.paused = true;
			merge.open();
		});
		merge.addEventListener("find", discover);
		merge.addEventListener("toys", event => refresh());
		dialogMerge.addEventListener("close", (event) => {
			scene.paused = false;
			scene.close();
			finish();
		});
		scene.addEventListener("fight", (event) => {
			scene.paused = true;
			fight.open();
		});
		fight.addEventListener("find", discover);
		dialogFight.addEventListener("close", (event) => {
			scene.paused = false;
			finish();
		});
		garland.addEventListener("open", event => album.open());
		toaster.addEventListener("rest", event => finish());
		dialogAlbum.addEventListener("close", event => finish());
		toaster.addEventListener("find", event => album.open(event.find));
		album.addEventListener("change", event => refresh());
		const visit = (audience: Audience): void => {
			location.search = `?for=${audience}`;
		};
		if (staged) {
			const autoplay = new Autoplay(body.getElement(HTMLDivElement, "div#autoplay"), content, merge);
			autoplay.addEventListener("start", event => void scene.welcome());
			autoplay.addEventListener("leave", event => visit(Audience.developers));
			return;
		}
		const invite = async (): Promise<void> => {
			if (Invitation.possible && !content.windowed) {
				content.windowed = await Invitation.ask(body.getElement(HTMLDialogElement, "dialog#invitation")) === Answer.refuse;
				refresh();
			}
			await scene.welcome();
		};
		void invite();

		if (audience !== Audience.developers) return;
		const review = new Review(body.getElement(HTMLElement, "section#review"), content);
		review.addEventListener("change", (event) => {
			garland.restore(content);
			refresh();
		});
		review.addEventListener("watch", event => visit(Audience.preview));
		review.addEventListener("restart", (event) => {
			cell.reset();
			location.reload();
		});
	}

	async catch(error: Error): Promise<void> {
		console.error(error);
	}
}
//#endregion

await AppController.launch();
