"use strict";

import "adaptive-extender/web";
import { Controller, MetadataInjector, URI } from "adaptive-extender/web";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AnalyticsController } from "../../environment/controllers/analytics-controller.js";
import { ClientBridge } from "../services/client-bridge.js";
import { ClientCodec } from "../services/client-codec.js";
import { ConversionService } from "../services/conversion-service.js";
import { VocabularyService } from "../services/vocabulary-service.js";
import { ConverterApp } from "../view/converter-app.js";

const { baseURI, body } = document;

//#region App controller
class AppController extends Controller {
	async run(): Promise<void> {
		void AnalyticsController.launch();
		const vocabularies = new VocabularyService(new ClientBridge(), new URI(baseURI));
		const service = new ConversionService(vocabularies, new ClientCodec());

		const divRoot = body.getElement(HTMLDivElement, "div#root");
		createRoot(divRoot).render(<StrictMode><ConverterApp service={service} /></StrictMode>);

		MetadataInjector.inject({
			type: "Application",
			name: "Telegram theme converter",
			webpage: new URI(baseURI),
			description: "Two-way conversion between Telegram Android and Telegram Desktop themes.",
			category: "Utility",
			os: "Any",
		});
	}

	async catch(error: Error): Promise<void> {
		console.error(error);
	}
}
//#endregion

await AppController.launch();
