"use strict";

import "adaptive-extender/web";
import { type ChangeEvent, type ReactElement, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { Progress, Stage } from "../models/progress.js";
import { Refusal } from "../models/refusal.js";
import { type ConversionService } from "../services/conversion-service.js";
import { type Sample, type SampleService } from "../services/sample-service.js";
import { FileDrop } from "./file-drop.js";
import { ResultPanel } from "./result-panel.js";
import { ThemeShelf } from "./theme-shelf.js";

//#region Converter app
export interface ConverterAppProps {
	service: ConversionService;
	shelf: SampleService;
}

export function ConverterApp({ service, shelf }: ConverterAppProps): ReactElement {
	const [progress, setProgress] = useState<Progress>(Progress.idle);
	const [samples, setSamples] = useState<readonly Sample[]>([]);
	const [hovered, setHovered] = useState<boolean>(false);
	const refTurn: RefObject<number> = useRef(0);
	const refInput: RefObject<HTMLInputElement | null> = useRef(null);
	const refChoose: RefObject<HTMLButtonElement | null> = useRef(null);
	const refStatus: RefObject<HTMLDivElement | null> = useRef(null);
	const { stage, file, conversion, message } = progress;

	const load = useCallback(async (): Promise<void> => {
		const turn = refTurn.current;
		try {
			setSamples(await shelf.load());
			if (turn === refTurn.current) setProgress(Progress.idle());
		} catch {
			if (turn === refTurn.current) setProgress(previous => previous.disconnect());
		}
	}, [shelf]);

	const convert = useCallback(async (source: File): Promise<void> => {
		const turn = ++refTurn.current;
		setProgress(previous => previous.work(source));
		try {
			const result = await service.convert(source);
			if (turn === refTurn.current) setProgress(previous => previous.finish(source, result));
		} catch (reason) {
			if (turn !== refTurn.current) return;
			setProgress(previous => reason instanceof Refusal ? previous.refuse(source, reason.message) : previous.disconnect());
		}
	}, [service]);

	useEffect(() => void load(), [load]);

	useEffect(() => {
		const drop = new FileDrop(setHovered, source => void convert(source));
		return drop.dispose.bind(drop);
	}, [convert]);

	useEffect(() => {
		if (stage === Stage.idle || stage === Stage.working) return;
		refStatus.current?.scrollIntoView({ block: "nearest" });
	}, [progress, stage]);

	const choose = (): void => refInput.current?.click();

	const accept = (event: ChangeEvent<HTMLInputElement>): void => {
		const { currentTarget } = event;
		const source = currentTarget.files?.item(0) ?? null;
		if (source === null) return;
		void convert(source);
		currentTarget.value = String.empty;
	};

	const retry = (): void => {
		refChoose.current?.focus();
		if (file !== null) return void convert(file);
		setProgress(Progress.idle());
		void load();
	};

	return (
		<main className="flex column with-gap large-gap with-padding large-padding">
			<header>
				<h1 className="font-larger-5">Telegram theme converter</h1>
				<p>Turn an Android theme into a Desktop one, or the other way round. Your file stays on this device.</p>
			</header>
			<div id="status" ref={refStatus} className="flex wrap alt-center with-gap" data-stage={stage}>
				<p role="status">{message}</p>
				<button id="retry" type="button" className="layer rounded with-padding" hidden={stage !== Stage.offline} onClick={retry}>Try again</button>
			</div>
			{conversion === null ? null : <ResultPanel conversion={conversion} />}
			<section id="source" className="rounded with-padding large-padding flex column center with-gap" data-compact={conversion !== null}>
				<input ref={refInput} type="file" accept=".attheme,.tdesktop-theme" hidden onChange={accept} />
				<button id="choose" ref={refChoose} type="button" className="rounded highlight-background with-padding large-padding flex center with-gap font-larger-2" onClick={choose}>
					<span className="icon in-line"></span>
					<span>Choose a theme</span>
				</button>
				<p>.attheme or .tdesktop-theme<span id="drop">, or drop it here</span></p>
			</section>
			<ThemeShelf samples={samples} onChoose={source => void convert(source)} />
			<p id="hover" className="layer rounded flex center font-larger-5" hidden={!hovered} aria-hidden="true">Drop to convert</p>
		</main>
	);
}
//#endregion
