"use strict";

import "adaptive-extender/web";
import { type CSSProperties, type KeyboardEvent, memo, type ReactElement, type RefObject, type SyntheticEvent, useEffect, useMemo, useRef } from "react";
import { type Conversion } from "../models/conversion.js";
import { KeyOutcome } from "../models/report.js";
import { Place, type Swatch } from "../models/swatch.js";

//#region Color map
export interface ColorMapProps {
	conversion: Conversion;
	swatch: Swatch;
	onChoose: (swatch: Swatch) => void;
}

interface ColorTilesProps {
	swatches: readonly Swatch[];
}

interface ColorChipProps {
	color: string | null;
	name: string | null;
}

interface ColorStyle extends CSSProperties {
	"--color-tile": string;
}

class TileStyle {
	static of(color: string | null): ColorStyle | undefined {
		return color === null ? undefined : { "--color-tile": color };
	}
}

const ColorTiles = memo(function ColorTiles({ swatches }: ColorTilesProps): ReactElement {
	const places = new Map(Object.values(Place).map(place => [place, new Array<number>()]));
	for (const [index, { place }] of swatches.entries()) places.get(place)?.push(index);
	return (
		<>
			{Array.from(places, ([place, indices]) => (
				<div key={place} role="group" aria-label={place} hidden={indices.length === 0}>
					<h3 className="font-smaller-1">{place}</h3>
					<ul role="presentation">
						{indices.map((index) => {
							const { key, before, after, outcome } = swatches[index];
							return <li key={key} id={`tile-${index}`} className="tile" role="option" aria-label={key} aria-selected={false} data-outcome={outcome} style={TileStyle.of(after ?? before)}></li>;
						})}
					</ul>
				</div>
			))}
		</>
	);
});

function ColorChip({ color, name }: ColorChipProps): ReactElement {
	return (
		<span className="chip flex column alt-center">
			<i className="tile" style={TileStyle.of(color)}></i>
			<code className="font-smaller-1">{name ?? "—"}</code>
		</span>
	);
}

export function ColorMap({ conversion, swatch, onChoose }: ColorMapProps): ReactElement {
	const { swatches } = conversion;
	const refMap: RefObject<HTMLDivElement | null> = useRef(null);
	const order = useMemo(() => {
		const places = Object.values(Place);
		return Array.from(swatches).sort((first, second) => places.indexOf(first.place) - places.indexOf(second.place));
	}, [swatches]);
	const index = order.indexOf(swatch);

	useEffect(() => {
		const liTile = refMap.current?.querySelector(`#tile-${index}`) ?? null;
		if (liTile === null) return;
		liTile.ariaSelected = "true";
		return () => void (liTile.ariaSelected = "false");
	}, [index, order]);

	const choose = ({ target }: SyntheticEvent): void => {
		if (!(target instanceof HTMLLIElement)) return;
		const chosen = order.at(Number(target.id.replace("tile-", String.empty)));
		if (chosen !== undefined) onChoose(chosen);
	};

	const move = (event: KeyboardEvent): void => {
		const step = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
		if (step === 0) return;
		event.preventDefault();
		const next = Math.max(0, Math.min(index + step, order.length - 1));
		onChoose(order[next]);
		refMap.current?.querySelector(`#tile-${next}`)?.scrollIntoView({ block: "nearest" });
	};

	return (
		<div id="colors" className="flex column with-gap">
			<div id="reading" className="layer flex center with-gap with-block-padding" aria-live="polite">
				<ColorChip color={swatch.before} name={swatch.origin} />
				<span className="icon in-line"></span>
				<ColorChip color={swatch.after} name={swatch.target} />
			</div>
			<p id="legend" className="flex wrap center with-gap font-smaller-1">
				{Object.values(KeyOutcome).map(outcome => <span key={outcome}><i className="tile" data-outcome={outcome}></i> <b>{conversion.count(outcome)}</b> {conversion.title(outcome)}</span>)}
			</p>
			<div id="map" ref={refMap} role="listbox" aria-label="Every colour of the theme" aria-activedescendant={`tile-${index}`} tabIndex={0} onPointerOver={choose} onClick={choose} onKeyDown={move}>
				<ColorTiles swatches={order} />
			</div>
		</div>
	);
}
//#endregion
