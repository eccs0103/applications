"use strict";

import "adaptive-extender/web";

//#region Invitation
export enum Answer {
	accept = "accept",
	refuse = "refuse",
	later = "",
}

export class Invitation {
	static get possible(): boolean {
		return document.fullscreenEnabled && document.fullscreenElement === null;
	}

	static async #expand(): Promise<void> {
		try {
			await document.documentElement.requestFullscreen({ navigationUI: "hide" });
		} catch (reason) {
			console.error(`Fullscreen failed cause:\n${Error.from(reason)}`);
		}
	}

	static async ask(dialogInvitation: HTMLDialogElement): Promise<string> {
		const { promise, resolve } = Promise.withResolvers<string>();
		dialogInvitation.getElement(HTMLButtonElement, "button#accept").addEventListener("click", event => void Invitation.#expand());
		dialogInvitation.addEventListener("close", event => resolve(dialogInvitation.returnValue), { once: true });
		dialogInvitation.showModal();
		return await promise;
	}
}
//#endregion
