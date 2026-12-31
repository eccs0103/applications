"use strict";

import "adaptive-extender/worker";
import { URI } from "adaptive-extender/worker";
import { type Conversion } from "../models/conversion.js";
import { type Bridge } from "./bridge.js";
import { type ConversionService } from "./conversion-service.js";

//#region Sample service
export interface Sample {
	file: File;
	conversion: Conversion;
}

export class SampleService {
	static #titles: readonly string[] = Object.freeze(["Access Granted", "Day", "Night", "Blue bubbles"]);

	#bridge: Bridge;
	#baseURI: Readonly<URI>;
	#conversions: ConversionService;

	constructor(bridge: Bridge, baseURI: Readonly<URI>, conversions: ConversionService) {
		this.#bridge = bridge;
		this.#baseURI = baseURI;
		this.#conversions = conversions;
	}

	static get titles(): readonly string[] { return SampleService.#titles; }

	async #open(title: string): Promise<Sample> {
		const name = `${title.toLowerCase().replaceAll(" ", "-")}.attheme`;
		const uri = new URI(`../themes/${name}`, this.#baseURI);
		const content = ReferenceError.suppress(await this.#bridge.read(uri), `Missing sample theme '${name}'`);
		const file = new File([content], `${title}.attheme`);
		return { file, conversion: await this.#conversions.convert(file) };
	}

	async load(): Promise<Sample[]> {
		return await Promise.all(SampleService.#titles.map(title => this.#open(title)));
	}
}
//#endregion
