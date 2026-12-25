"use strict";

import "adaptive-extender/web";
import { Controller } from "adaptive-extender/web";
import { AnalyticsController } from "../../environment/controllers/analytics-controller.js";
import { Find, Progress } from "../models/progress.js";
import { Garland } from "../view/garland.js";
import { Girl, Mood } from "../view/girl.js";
import { Review } from "../view/review.js";
import { Scene } from "../view/scene.js";

//#region App controller
class AppController extends Controller {
	async run(): Promise<void> {
		void AnalyticsController.launch();

		const { body } = document;
		const svgYard = body.getElement(SVGSVGElement, "svg#yard");
		const girl = new Girl(svgYard.getElement(SVGGElement, "g#girl"));
		const garland = new Garland(body.getElement(SVGSVGElement, "svg#garland"));
		const scene = new Scene(svgYard, girl);

		const cell = localStorage.openPortableCell("Winter yard\\Progress", Progress, new Progress());
		const { content } = cell;
		const refresh = () => {
			girl.wear(content);
			garland.light(content);
			cell.content = content;
		};
		if (content.finds.size > 0) svgYard.classList.add("started");
		refresh();

		scene.addEventListener("find", (event) => {
			if (!content.discover(event.find)) return;
			void girl.feel(Mood.glad, 1600);
			refresh();
		});
		scene.addEventListener("dress", (event) => {
			girl.twirl();
			content.discover(Find.twirl);
			content.dress();
			refresh();
		});

		if (location.hash !== "#review") return;
		const review = new Review(body.getElement(HTMLElement, "section#review"), content);
		review.addEventListener("change", event => refresh());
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
