"use strict";

import "adaptive-extender/core";

//#region Response factory
export class ResponseFactory {
	static #CORS: Record<string, string> = {
		["Access-Control-Allow-Origin"]: "*",
		["Access-Control-Allow-Methods"]: "GET, POST, OPTIONS",
		["Access-Control-Allow-Headers"]: "Content-Type",
	};

	#headers(): Headers {
		return new Headers(ResponseFactory.#CORS);
	}

	preflight(): Response {
		return new Response(null, { status: 204, headers: this.#headers() });
	}

	json(body: unknown): Response {
		return Response.json(body, { headers: this.#headers() });
	}

	noContent(): Response {
		return new Response(null, { status: 204, headers: this.#headers() });
	}

	error(status: number, message: string): Response {
		return new Response(message, { status, headers: this.#headers() });
	}
}
//#endregion
