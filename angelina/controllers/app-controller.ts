"use strict";

import "adaptive-extender/web";
import { Controller, URI } from "adaptive-extender/web";
import { AnalyticsController } from "../../environment/controllers/analytics-controller.js";
import { WinterYard } from "../view/winter-yard.js";

//#region App controller
class AppController extends Controller {
	async run(): Promise<void> {
		void AnalyticsController.launch();

		new WinterYard(document.body, new URI(location.href).searchParams.get("for"));
	}

	async catch(error: Error): Promise<void> {
		console.error(error);
	}
}
//#endregion

await AppController.launch();
