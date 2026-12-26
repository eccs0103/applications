"use strict";

import "adaptive-extender/core";
import { type URI } from "adaptive-extender/core";
import { SubscriptionRecord } from "../models/subscription-record.js";

//#region Subscription store
export class SubscriptionStore {
	#namespace: KVNamespace;

	constructor(namespace: KVNamespace) {
		this.#namespace = namespace;
	}

	#parse(text: string): URI | null {
		try {
			return SubscriptionRecord.import(JSON.parse(text), "subscription").endpoint;
		} catch {
			return null;
		}
	}

	async save(text: string): Promise<URI | null> {
		const endpoint = this.#parse(text);
		if (endpoint === null) return null;
		await this.#namespace.put(endpoint.href, text);
		return endpoint;
	}

	async remove(endpoint: Readonly<URI>): Promise<void> {
		await this.#namespace.delete(endpoint.href);
	}

	async listEndpoints(): Promise<string[]> {
		const namespace = this.#namespace;
		const endpoints: string[] = [];
		let cursor: string | null = null;
		do {
			const page: KVNamespaceListResult<unknown> = await namespace.list({ cursor });
			for (const { name } of page.keys) endpoints.push(name);
			cursor = page.list_complete ? null : page.cursor;
		} while (cursor !== null);
		return endpoints;
	}
}
//#endregion
