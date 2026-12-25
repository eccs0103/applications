"use strict";

import "adaptive-extender/web";
import { FastEngine } from "adaptive-extender/web";
import { Find, type Progress } from "../models/progress.js";
import { Spring } from "../models/spring.js";
import { Strand } from "../models/strand.js";

const { abs, exp, min, max, sin, trunc } = Math;

//#region Bulb
class Bulb {
	#gBulb: SVGGElement;
	#gLight: SVGGElement;
	#glow: Spring = new Spring(620, 30);
	#swell: Spring = new Spring(300, 9);
	lit: boolean = false;

	constructor(gBulb: SVGGElement) {
		this.#gBulb = gBulb;
		this.#gLight = gBulb.getElement(SVGGElement, "g");
	}

	get calm(): boolean {
		const { value, target } = this.#glow;
		return abs(value - target) < 0.01 && abs(this.#swell.value) < 0.01;
	}

	get center(): DOMPoint {
		const matrix = this.#gBulb.getScreenCTM();
		if (matrix === null) throw new ReferenceError("The garland is not visible");
		return new DOMPoint(0, 11).matrixTransform(matrix);
	}

	shine(level: number): void {
		this.#glow.target = level;
	}

	swell(force: number): void {
		this.#swell.push(force);
	}

	update(seconds: number): void {
		const glow = this.#glow;
		const swell = this.#swell;
		glow.update(seconds);
		swell.update(seconds);
		const gLight = this.#gLight;
		gLight.setAttribute("opacity", max(0, min(1, glow.value)).toFixed(3));
		gLight.classList.toggle("lit", glow.target > 0.9);
	}

	place(strand: Strand, index: number): void {
		const swell = this.#swell.value;
		const x = strand.x(index).toFixed(2);
		const y = strand.y(index).toFixed(2);
		this.#gBulb.setAttribute("transform", `translate(${x} ${y}) rotate(${strand.tilt(index).toFixed(2)}) scale(${(1 + swell * 0.8).toFixed(3)} ${(1 + swell).toFixed(3)})`);
	}
}
//#endregion

//#region Garland
interface GarlandEventMap {
	"open": Event;
}

export class Garland extends EventTarget {
	static #width: number = 360;
	static #half: number = 7;
	static #duration: number = 6400;
	static #beats: readonly number[] = [3, 3.3, 3.6, 3.9, 4.2, 4.9];
	static #motion: MediaQueryList = matchMedia("(prefers-reduced-motion: reduce)");
	#buttonGarland: HTMLButtonElement;
	#pathsWire: readonly SVGPathElement[];
	#gTag: SVGGElement;
	#textCount: SVGTextElement;
	#strands: readonly Strand[] = Garland.#hang();
	#rows: readonly Bulb[][] = [[], []];
	#bulbs: Map<Find, Bulb> = new Map();
	#hop: Spring = new Spring(240, 8);
	#engine: FastEngine = new FastEngine({ launch: true });
	#show: number | null = null;

	constructor(buttonGarland: HTMLButtonElement) {
		super();
		this.#buttonGarland = buttonGarland;
		const [gUpper, gLower] = buttonGarland.getElements(SVGGElement, "g[data-part=\"strand\"]");
		this.#pathsWire = [gUpper.getElement(SVGPathElement, "path.wire"), gLower.getElement(SVGPathElement, "path.wire")];
		this.#gTag = buttonGarland.getElement(SVGGElement, "g.tag");
		this.#textCount = buttonGarland.getElement(SVGTextElement, "text.count");
		const finds: Find[] = Object.values(Find).filter(find => find !== Find.ending);
		finds.splice(Garland.#half, 0, Find.ending);
		const [upper, lower] = this.#rows;
		const { count } = this.#strands[0];
		for (const [index, find] of finds.entries()) {
			const gBulb = Garland.#draw(find, index);
			const bulb = new Bulb(gBulb);
			this.#bulbs.set(find, bulb);
			(index < count ? gUpper : gLower).append(gBulb);
			(index < count ? upper : lower).push(bulb);
		}
		const engine = this.#engine;
		engine.addEventListener("trigger", event => this.#update(min(0.05, engine.delta)));
		buttonGarland.addEventListener("click", event => this.dispatchEvent(new Event("open")));
		buttonGarland.addEventListener("pointerdown", event => this.#brush(event, 210));
		buttonGarland.addEventListener("pointermove", event => this.#brush(event, event.movementX.clamp(-14, 14)));
	}

	addEventListener<K extends keyof GarlandEventMap>(type: K, listener: (this: Garland, event: GarlandEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
	addEventListener(type: string, listener: EventListenerOrEventListenerObject, options: boolean | AddEventListenerOptions = false): void {
		super.addEventListener(type, listener, options);
	}

	static #hang(): Strand[] {
		const width = Garland.#width;
		const half = Garland.#half;
		const left = Array.from({ length: half }, (unused, index) => 9 + index * 23.6);
		const right = left.map(spot => width - spot).reverse();
		const upper = [...left, width / 2, ...right];
		const { length } = upper;
		const lower = Array.from({ length }, (unused, index) => 12 + index * (width - 24) / (length - 1));
		return [new Strand(upper, width / 2, 11), new Strand(lower, width, 16)];
	}

	static #draw(find: Find, index: number): SVGGElement {
		const star = find === Find.ending;
		const gBulb = Garland.#element("g");
		gBulb.classList.add("bulb", star ? "star" : `glass-${index % 5}`);
		const shape = star ? "star" : "bulb";
		const useHalo = Garland.#copy(`${shape}-halo`);
		useHalo.classList.add("halo");
		const gLight = Garland.#element("g");
		gLight.append(useHalo, Garland.#copy(`${shape}-light`));
		gBulb.append(Garland.#copy(`${shape}-dark`), gLight);
		return gBulb;
	}

	static #copy(id: string): SVGUseElement {
		const use = Garland.#element("use");
		use.setAttribute("href", `#${id}`);
		return use;
	}

	static #element<K extends keyof SVGElementTagNameMap>(name: K): SVGElementTagNameMap[K] {
		return document.createElementNS("http://www.w3.org/2000/svg", name);
	}

	restore(progress: Progress): void {
		const { finds } = progress;
		for (const [find, bulb] of this.#bulbs) {
			bulb.lit = finds.has(find);
			bulb.shine(Number(bulb.lit));
		}
		this.#count();
	}

	light(find: Find): void {
		const bulb = this.#bulb(find);
		bulb.lit = true;
		bulb.shine(1);
		bulb.swell(find === Find.ending ? 15 : 11);
		this.#hop.push(5);
		this.#hit(bulb, 190);
		this.#count();
	}

	place(find: Find): DOMPoint {
		return this.#bulb(find).center;
	}

	async finale(): Promise<void> {
		this.#show = 0;
		this.#engine.launched = true;
		await Promise.asTimeout(Garland.#duration);
		this.#show = null;
		for (const bulb of this.#bulbs.values()) {
			bulb.lit = true;
			bulb.shine(1);
		}
		this.#count();
	}

	#bulb(find: Find): Bulb {
		const bulb = this.#bulbs.get(find);
		if (bulb === undefined) throw new ReferenceError(`No bulb for '${find}'`);
		return bulb;
	}

	#count(): void {
		const { size } = this.#bulbs;
		let lit = 0;
		for (const bulb of this.#bulbs.values()) lit += Number(bulb.lit);
		this.#textCount.textContent = `${lit} / ${size}`;
		this.#buttonGarland.setAttribute("aria-label", `Trophies: ${lit} of ${size}. Open the album`);
		this.#engine.launched = true;
	}

	#brush(event: PointerEvent, force: number): void {
		const { left, width } = this.#buttonGarland.getBoundingClientRect();
		this.#sway((event.clientX - left) / width * Garland.#width, force);
	}

	#hit(bulb: Bulb, force: number): void {
		for (const [row, bulbs] of this.#rows.entries()) {
			const index = bulbs.indexOf(bulb);
			if (index < 0 || Garland.#motion.matches) continue;
			const strand = this.#strands[row];
			strand.hit(strand.x(index), force);
		}
		this.#engine.launched = true;
	}

	#sway(place: number, force: number): void {
		if (Garland.#motion.matches) return;
		for (const strand of this.#strands) strand.hit(place, force);
		this.#engine.launched = true;
	}

	#update(seconds: number): void {
		const show = this.#show;
		if (show !== null) {
			this.#show = show + seconds;
			this.#perform(show, show + seconds);
		}
		let calm = show === null;
		for (const [row, strand] of this.#strands.entries()) {
			strand.update(seconds);
			this.#pathsWire[row].setAttribute("d", Garland.#wire(strand));
			for (const [index, bulb] of this.#rows[row].entries()) {
				bulb.update(seconds);
				bulb.place(strand, index);
				calm &&= bulb.calm;
			}
			calm &&= strand.calm;
		}
		this.#dangle(seconds);
		calm &&= abs(this.#hop.value) < 0.01;
		if (calm) this.#engine.launched = false;
	}

	#dangle(seconds: number): void {
		const hop = this.#hop;
		hop.update(seconds);
		const [, lower] = this.#strands;
		const half = Garland.#half;
		const { value } = hop;
		this.#gTag.setAttribute("transform", `translate(${lower.x(half)} ${lower.y(half).toFixed(2)}) rotate(${(lower.tilt(half) * -0.5).toFixed(2)}) scale(${(1 + value * 0.6).toFixed(3)} ${(1 - value * 0.4).toFixed(3)})`);
	}

	static #wire(strand: Strand): string {
		const { count } = strand;
		const width = Garland.#width;
		let text = "M-240 -64Q-60 -18 0 0";
		for (let index = 0; index < count; index++) {
			const x = strand.x(index);
			const y = strand.y(index);
			const last = index === count - 1;
			const right = last ? width : (x + strand.x(index + 1)) / 2;
			const down = last ? 0 : (y + strand.y(index + 1)) / 2;
			text += `Q${x.toFixed(1)} ${y.toFixed(2)} ${right.toFixed(1)} ${down.toFixed(2)}`;
		}
		return `${text}Q${width + 60} -18 ${width + 240} -64`;
	}

	#perform(before: number, now: number): void {
		const still = Garland.#motion.matches;
		for (const [row, bulbs] of this.#rows.entries()) {
			for (const [index, bulb] of bulbs.entries()) {
				const star = row === 0 && index === Garland.#half;
				if (still) bulb.shine(Number(star ? now > 4.8 : bulb.lit || now > index * 0.3));
				else if (star) bulb.shine(Garland.#wait(now));
				else bulb.shine(Garland.#glow(now, abs(row * Garland.#width - this.#strands[row].x(index)), index + row));
			}
		}
		const beats = Garland.#beats;
		const beat = beats.findIndex(time => time > before && time <= now);
		if (beat < 0 || still) return;
		const last = beat === beats.length - 1;
		const place = beat % 2 === 0 ? 90 : 270;
		this.#sway(last ? Garland.#width / 2 : place, last ? 300 : 90);
		if (!last) return;
		this.#hop.push(8);
		for (const bulb of this.#bulbs.values()) bulb.swell(6);
		this.#bulb(Find.ending).swell(17);
	}

	static #wait(now: number): number {
		if (now < 3) return 0;
		if (now < 4.9) return 0.12 + 0.1 * sin(now * 5);
		return 1;
	}

	static #glow(now: number, place: number, index: number): number {
		const width = Garland.#width;
		const distance = abs(place - width / 2) / (width / 2);
		if (now < 0.9) return Number(now < (1 - distance) * 0.7);
		if (now < 2.9) {
			const head = (now - 0.9) % 1 * (width + 160);
			return head < place ? 0 : min(1, exp((place - head + 90) / 70));
		}
		if (now < 4.4) return Number((index + trunc((now - 2.9) / 0.3)) % 2 === 0);
		return Number(now > 4.9 + distance * 0.45);
	}
}
//#endregion
