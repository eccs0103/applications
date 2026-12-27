"use strict";

import "adaptive-extender/core";
import { type Random } from "adaptive-extender/core";

const { abs, atan2, hypot, max, min, exp, sign, trunc, round } = Math;

//#region Field
export interface Point {
	x: number;
	y: number;
}

export class Spot implements Point {
	#x: number;
	#y: number;
	#scale: number;

	constructor(x: number, y: number, scale: number) {
		this.#x = x;
		this.#y = y;
		this.#scale = scale;
	}

	get x(): number {
		return this.#x;
	}

	get y(): number {
		return this.#y;
	}

	get scale(): number {
		return this.#scale;
	}

	toward(spot: Spot, part: number): Spot {
		const x = this.#x;
		const y = this.#y;
		const scale = this.#scale;
		return new Spot(x + (spot.x - x) * part, y + (spot.y - y) * part, scale + (spot.scale - scale) * part);
	}

	distance({ x, y }: Point): number {
		return hypot(x - this.#x, y - this.#y);
	}

	inside(point: Point): Point {
		const scale = this.#scale;
		return { x: (point.x - this.#x) / scale, y: (point.y - this.#y) / scale };
	}

	outside(point: Point): Spot {
		const scale = this.#scale;
		return new Spot(this.#x + point.x * scale, this.#y + point.y * scale, scale);
	}
}

export enum Fur {
	ginger = "ginger",
	grey = "grey",
	black = "black",
}

export interface Camp {
	post: Spot;
	fir: Spot | null;
	bed: Spot;
	line: Spot;
	nest: Spot;
}

export class Field {
	static tall: Field = new Field(new Spot(88, 616, 0.85), new Spot(104, 128, 1), {
		[Fur.ginger]: { post: new Spot(252, 456, 1.12), fir: null, bed: new Spot(298, 474, 1.12), line: new Spot(216, 606, 1.14), nest: new Spot(171, 584, 1.22) },
		[Fur.grey]: { post: new Spot(92, 378, 0.98), fir: new Spot(52, 370, 1.55), bed: new Spot(158, 394, 0.98), line: new Spot(294, 602, 1.08), nest: new Spot(42, 557, 0.98) },
		[Fur.black]: { post: new Spot(276, 318, 0.86), fir: new Spot(312, 310, 1.35), bed: new Spot(218, 332, 0.86), line: new Spot(364, 608, 1.12), nest: new Spot(226, 626, 1.22) },
	});
	static wide: Field = new Field(new Spot(104, 346, 0.82), new Spot(236, 74, 1), {
		[Fur.ginger]: { post: new Spot(318, 284, 1.05), fir: null, bed: new Spot(384, 300, 1.05), line: new Spot(262, 336, 1.14), nest: new Spot(184, 314, 1.17) },
		[Fur.grey]: { post: new Spot(456, 236, 0.94), fir: new Spot(484, 228, 1.4), bed: new Spot(394, 252, 0.94), line: new Spot(346, 326, 1.12), nest: new Spot(58, 289, 0.95) },
		[Fur.black]: { post: new Spot(572, 200, 0.84), fir: new Spot(604, 192, 1.2), bed: new Spot(514, 212, 0.84), line: new Spot(426, 340, 1.12), nest: new Spot(250, 350, 1.22) },
	});
	#girl: Spot;
	#moon: Spot;
	#camps: Readonly<Record<Fur, Camp>>;

	constructor(girl: Spot, moon: Spot, camps: Readonly<Record<Fur, Camp>>) {
		this.#girl = girl;
		this.#moon = moon;
		this.#camps = camps;
	}

	get girl(): Spot {
		return this.#girl;
	}

	get moon(): Spot {
		return this.#moon;
	}

	get visit(): Spot {
		return this.camp(Fur.black).nest;
	}

	get horizon(): number {
		return this.camp(Fur.black).post.y - 30;
	}

	camp(fur: Fur): Camp {
		return this.#camps[fur];
	}

	aim(point: Point): Spot {
		const { horizon } = this;
		if (point.y < horizon) return new Spot(point.x, point.y, 0.4);
		const { y, scale } = this.#girl;
		const part = min(1, (point.y - horizon) / (y - horizon));
		return new Spot(point.x, point.y, 0.7 + (scale - 0.7) * part);
	}
}
//#endregion

//#region Wall
export class Wall {
	static #regrowth: number = 0.05;
	#half: number;
	#tall: number;
	#columns: number[] = Array.from({ length: 9 }, () => 1);

	constructor(half: number, tall: number) {
		this.#half = half;
		this.#tall = tall;
	}

	get half(): number {
		return this.#half;
	}

	get columns(): readonly number[] {
		return this.#columns;
	}

	crest(x: number): number {
		const half = this.#half;
		if (abs(x) > half) return 0;
		const columns = this.#columns;
		const place = (x + half) / (2 * half) * (columns.length - 1);
		const index = min(columns.length - 2, trunc(place));
		const part = place - index;
		return (columns[index] * (1 - part) + columns[index + 1] * part) * this.#tall;
	}

	stops(point: Point): boolean {
		const crest = this.crest(point.x);
		return crest > 0 && -point.y <= crest && point.y <= 16;
	}

	hit(x: number, force: number): void {
		const half = this.#half;
		const columns = this.#columns;
		for (let index = 0; index < columns.length; index++) {
			const distance = abs(index / (columns.length - 1) * 2 * half - half - x) / half;
			columns[index] = max(0.12, columns[index] - force * max(0, 1 - distance * 2));
		}
	}

	flatten(): void {
		this.#columns.fill(0.12);
	}

	update(seconds: number): void {
		const columns = this.#columns;
		const growth = Wall.#regrowth * seconds;
		for (let index = 0; index < columns.length; index++) columns[index] = min(1, columns[index] + growth);
	}
}
//#endregion

//#region Ball
export interface BallOptions {
	owner: Fur | null;
	from: Spot;
	to: Spot;
	radius: number;
	span: number;
	spent: boolean;
}

export class Ball {
	#owner: Fur | null;
	#from: Spot;
	#to: Spot;
	#radius: number;
	#span: number;
	#spent: boolean;
	#time: number = 0;

	constructor(options: BallOptions) {
		const { owner, from, to, radius, span, spent } = options;
		this.#owner = owner;
		this.#from = from;
		this.#to = to;
		this.#radius = radius;
		this.#span = span;
		this.#spent = spent;
	}

	get owner(): Fur | null {
		return this.#owner;
	}

	get to(): Spot {
		return this.#to;
	}

	get spent(): boolean {
		return this.#spent;
	}

	get part(): number {
		return min(1, this.#time / this.#span);
	}

	get landed(): boolean {
		return this.#time >= this.#span;
	}

	get spot(): Spot {
		const { part } = this;
		const { x, y, scale } = this.#from.toward(this.#to, part);
		return new Spot(x, y - 4 * this.#height * part * (1 - part), scale);
	}

	get #height(): number {
		return this.#spent ? 0 : 26 + this.#from.distance(this.#to) * 0.22;
	}

	get angle(): number {
		const from = this.#from;
		const to = this.#to;
		return atan2(to.y - from.y - this.#height * 4 * (1 - 2 * this.part), to.x - from.x);
	}

	get stretch(): number {
		return min(0.22, this.#from.distance(this.#to) * 0.0005);
	}

	get radius(): number {
		return this.#radius * this.spot.scale;
	}

	touches(ball: Ball): boolean {
		return this.spot.distance(ball.spot) < this.radius + ball.radius + 3;
	}

	update(seconds: number): void {
		this.#time += seconds;
	}
}
//#endregion

//#region Fir
export class Fir {
	#spot: Spot;
	#bare: number = 0;
	#fall: number = 0;

	constructor(spot: Spot) {
		this.#spot = spot;
	}

	get spot(): Spot {
		return this.#spot;
	}

	get laden(): boolean {
		return this.#bare <= 0;
	}

	covers(point: Point): boolean {
		const { x, y } = this.#spot.inside(point);
		const top = y + 116;
		return top > -4 && top < 104 && abs(x) < 10 + top * 0.42;
	}

	shed(): boolean {
		if (!this.laden) return false;
		this.#bare = 14;
		this.#fall = 0.45;
		return true;
	}

	update(seconds: number): boolean {
		const fall = this.#fall;
		this.#bare -= seconds;
		this.#fall = fall - seconds;
		return fall > 0 && fall <= seconds;
	}
}
//#endregion

//#region Rival
export enum Act {
	hidden = "hidden",
	reveal = "reveal",
	peek = "peek",
	wind = "wind",
	throw = "throw",
	capped = "capped",
	knocked = "knocked",
	dizzy = "dizzy",
	buried = "buried",
	laugh = "laugh",
	flinch = "flinch",
	hope = "hope",
	flat = "flat",
	cheer = "cheer",
	surrender = "surrender",
	asleep = "asleep",
	mercy = "mercy",
	puzzled = "puzzled",
	peer = "peer",
	walk = "walk",
	sniff = "sniff",
	bow = "bow",
	gift = "gift",
	sit = "sit",
	purr = "purr",
}

interface Pace {
	span: number;
	height: number;
}

export interface Character {
	wind: number;
	flight: number;
	radius: number;
	error: number;
	rest: number;
	force: number;
	hand: Point;
}

export class Rival {
	static #characters: Readonly<Record<Fur, Character>> = {
		[Fur.ginger]: { wind: 1.15, flight: 0.95, radius: 8.5, error: 34, rest: 1.3, force: 0.4, hand: { x: 26, y: -96 } },
		[Fur.grey]: { wind: 1.7, flight: 1.6, radius: 19, error: 26, rest: 2.2, force: 0.8, hand: { x: 0, y: -132 } },
		[Fur.black]: { wind: 0.6, flight: 0.62, radius: 6.5, error: 44, rest: 1.8, force: 0.28, hand: { x: 24, y: -86 } },
	};
	static #paces: Readonly<Record<Act, Pace>> = {
		[Act.hidden]: { span: 0, height: 0 },
		[Act.reveal]: { span: 1.9, height: 1 },
		[Act.peek]: { span: 0.5, height: 1 },
		[Act.wind]: { span: 0, height: 1 },
		[Act.throw]: { span: 0.7, height: 1 },
		[Act.capped]: { span: 1.9, height: 1 },
		[Act.knocked]: { span: 1.4, height: 0.3 },
		[Act.dizzy]: { span: 2.8, height: 1 },
		[Act.buried]: { span: 2.2, height: 0.55 },
		[Act.laugh]: { span: 1.3, height: 1 },
		[Act.flinch]: { span: 0.9, height: 0.12 },
		[Act.hope]: { span: 2.6, height: 1 },
		[Act.flat]: { span: 2.1, height: 1 },
		[Act.cheer]: { span: 7.6, height: 1 },
		[Act.surrender]: { span: 1.7, height: 1 },
		[Act.asleep]: { span: 0, height: 0.5 },
		[Act.mercy]: { span: 1.2, height: 0.5 },
		[Act.puzzled]: { span: 0, height: 1 },
		[Act.peer]: { span: 0, height: 1 },
		[Act.walk]: { span: 0, height: 0.5 },
		[Act.sniff]: { span: 0, height: 0.4 },
		[Act.bow]: { span: 1.6, height: 0.5 },
		[Act.gift]: { span: 1.6, height: 0.5 },
		[Act.sit]: { span: 0, height: 0.5 },
		[Act.purr]: { span: 0, height: 0.5 },
	};
	#fur: Fur;
	#camp: Camp;
	#fir: Fir | null;
	#wall: Wall = new Wall(46, 46);
	#act: Act = Act.hidden;
	#time: number = 0;
	#span: number = 0;
	#rise: number = 0;
	#hits: number = 0;
	#streak: number = 0;
	#pause: number = 0;
	#from: Spot;
	#to: Spot;
	#road: number = 1;
	#trip: number = 1;

	constructor(fur: Fur, camp: Camp) {
		this.#fur = fur;
		this.#camp = camp;
		this.#fir = camp.fir === null ? null : new Fir(camp.fir);
		this.#from = camp.post;
		this.#to = camp.post;
	}

	get fur(): Fur {
		return this.#fur;
	}

	get camp(): Camp {
		return this.#camp;
	}

	get fir(): Fir | null {
		return this.#fir;
	}

	get wall(): Wall {
		return this.#wall;
	}

	get act(): Act {
		return this.#act;
	}

	get time(): number {
		return this.#time;
	}

	get part(): number {
		const span = this.#span;
		return span === 0 ? 1 : min(1, this.#time / span);
	}

	get rise(): number {
		return this.#rise;
	}

	get hits(): number {
		return this.#hits;
	}

	get beaten(): boolean {
		return this.#hits >= 5;
	}

	get #hops(): number {
		return max(1, round(this.#from.distance(this.#to) / 95));
	}

	get moving(): boolean {
		return this.#trip < 1;
	}

	get leaving(): boolean {
		return this.#from === this.#camp.post && this.#trip * this.#hops < 1;
	}

	get arriving(): boolean {
		const hops = this.#hops;
		return this.#trip * hops >= hops - 1;
	}

	get bound(): Spot {
		return this.#to;
	}

	get leap(): number {
		return max(0, (this.#trip * this.#hops % 1 - 0.2) / 0.8);
	}

	get spot(): Spot {
		const from = this.#from;
		const to = this.#to;
		if (!this.moving) return to;
		const hops = this.#hops;
		return from.toward(to, (trunc(this.#trip * hops) + this.leap) / hops);
	}

	get heading(): number {
		return this.moving ? sign(this.#to.x - this.#from.x) : 0;
	}

	get home(): boolean {
		return this.#to === this.#camp.post && !this.moving;
	}

	get head(): Spot {
		return this.spot.outside({ x: 0, y: -30 - 48 * this.#rise });
	}

	get character(): Character {
		return Rival.#characters[this.#fur];
	}

	settle(before: Field, field: Field): void {
		const { bed, line, nest } = this.#camp;
		const camp = field.camp(this.#fur);
		const { post, fir } = camp;
		const spots: ReadonlyMap<Spot, Spot> = new Map([[before.visit, field.visit], [bed, camp.bed], [line, camp.line], [nest, camp.nest]]);
		const spot = spots.get(this.#to) ?? post;
		this.#camp = camp;
		this.#fir = fir === null ? null : new Fir(fir);
		this.#from = spot;
		this.#to = spot;
		this.#trip = 1;
	}

	do(act: Act): void;
	do(act: Act, span: number): void;
	do(act: Act, span: number = Rival.#paces[act].span): void {
		this.#act = act;
		this.#span = span;
		this.#time = 0;
	}

	hide(random: Random, ease: number): void {
		this.do(Act.hidden, this.character.rest * random.number(0.6, 1.4) * (1 + ease * 0.2));
	}

	prepare(): void {
		this.do(Act.wind, this.character.wind);
	}

	throw(random: Random, target: Point, ease: number): Ball {
		const { flight, radius, error, hand } = this.character;
		const spread = error * (1 + ease * 0.45);
		const from = this.spot.outside(hand);
		const to = new Spot(target.x + random.number(-spread, spread), target.y + random.number(-spread, spread), 1.3);
		this.do(Act.throw);
		return new Ball({ owner: this.#fur, from, to, radius, span: flight, spent: false });
	}

	go(spot: Spot, span: number): void {
		this.#from = this.spot;
		this.#to = spot;
		this.#trip = 0;
		this.#road = span;
	}

	meet(point: Point): Beat | null {
		const act = this.#act;
		const wall = this.#wall;
		const { x, y } = this.spot.inside(point);
		if (this.home && wall.stops({ x, y })) {
			wall.hit(x, 0.42);
			if (act === Act.hidden) this.do(Act.flinch);
			return Beat.wall;
		}
		const lying = act === Act.asleep || act === Act.mercy;
		const height = 48 * this.#rise;
		const distance = hypot(x, y + 30 + height);
		const head = !lying && distance < 31;
		const body = lying ? abs(x) < 46 && y < 8 && y > -44 : abs(x) < 32 && y < 6 && y > -14 - height;
		if (head || body) {
			if (!this.beaten) return this.#suffer(head ? Beat.head : Beat.body);
			if (act === Act.asleep) this.do(Act.mercy);
			return Beat.mercy;
		}
		if (distance >= 84) return null;
		if (act !== Act.peek && act !== Act.throw && act !== Act.hope && act !== Act.laugh) return null;
		this.do(distance < 46 ? Act.flinch : Act.laugh);
		return Beat.miss;
	}

	#suffer(beat: Beat): Beat {
		this.#hits++;
		this.#streak = this.#pause < 2.4 ? this.#streak + 1 : 1;
		this.#pause = 0;
		if (this.beaten) {
			this.do(Act.surrender);
			return Beat.surrender;
		}
		if (this.#streak >= 3) {
			this.#streak = 0;
			this.do(Act.dizzy);
			return Beat.dizzy;
		}
		this.do(beat === Beat.head ? Act.capped : Act.knocked);
		return beat;
	}

	bury(): void {
		if (this.beaten || !this.home) return;
		if (this.#suffer(Beat.head) !== Beat.surrender) this.do(Act.buried);
	}

	flatten(): void {
		this.#hits = min(5, this.#hits + 2);
		this.#wall.flatten();
		this.do(Act.flat);
	}

	update(seconds: number): boolean {
		const span = this.#span;
		const before = this.#time;
		this.#time = before + seconds;
		this.#pause += seconds;
		this.#trip = min(1, this.#trip + seconds / this.#road);
		const rise = this.#rise;
		const { height } = Rival.#paces[this.#act];
		this.#rise = rise + (height - rise) * (1 - exp(-12 * seconds));
		this.#wall.update(seconds);
		return before < span && this.#time >= span;
	}
}
//#endregion

//#region Shelter
class Shelter {
	static #limit: number = 4;
	#melt: number = 0;
	wall: Wall = new Wall(108, 76);
	snow: number = 0;
	ducked: boolean = false;

	get chest(): Point {
		return { x: 0, y: this.ducked ? -66 : -112 };
	}

	meet({ x, y }: Point, force: number): Beat | null {
		const { ducked, wall } = this;
		if (wall.stops({ x, y })) {
			wall.hit(x, force);
			return Beat.shield;
		}
		const deep = ducked ? 84 : 0;
		const caught = hypot(x, y + 151 - deep) < 44 || (abs(x) < 34 && y > -125 + deep);
		if (!caught) return null;
		if (ducked && wall.crest(x) >= 34) return Beat.dodge;
		this.#melt = 0;
		return ++this.snow < Shelter.#limit ? Beat.hurt : Beat.covered;
	}

	thaw(seconds: number): void {
		this.#melt += seconds;
		if (this.#melt <= 7) return;
		this.#melt = 0;
		this.snow = max(0, this.snow - 1);
	}
}
//#endregion

//#region Cat fight
export enum Phase {
	intro = "intro",
	fight = "fight",
	covered = "covered",
	giant = "giant",
	roll = "roll",
	victory = "victory",
	truce = "truce",
}

export enum Beat {
	head = "head",
	body = "body",
	dizzy = "dizzy",
	wall = "wall",
	miss = "miss",
	mercy = "mercy",
	surrender = "surrender",
	fir = "fir",
	bare = "bare",
	buried = "buried",
	moon = "moon",
	sky = "sky",
	snow = "snow",
	burst = "burst",
	throw = "throw",
	hurt = "hurt",
	shield = "shield",
	dodge = "dodge",
	covered = "covered",
	flat = "flat",
	doubt = "doubt",
	alarm = "alarm",
	gift = "gift",
}

export class Incident {
	#beat: Beat;
	#spot: Spot;
	#fur: Fur | null;

	constructor(beat: Beat, spot: Spot, fur: Fur | null) {
		this.#beat = beat;
		this.#spot = spot;
		this.#fur = fur;
	}

	get beat(): Beat {
		return this.#beat;
	}

	get spot(): Spot {
		return this.#spot;
	}

	get fur(): Fur | null {
		return this.#fur;
	}
}

interface Cue {
	moment: number;
	fur: Fur;
	act: Act;
	span: number | null;
}

export class CatFight {
	static #doubts: readonly number[] = Object.freeze([4, 5.6, 6.8, 9.6]);
	static #scripts: ReadonlyMap<Phase, readonly Cue[]> = new Map([
		[Phase.intro, [
			{ moment: 0.5, fur: Fur.ginger, act: Act.reveal, span: null },
			{ moment: 0.95, fur: Fur.grey, act: Act.reveal, span: null },
			{ moment: 1.4, fur: Fur.black, act: Act.reveal, span: null },
		]],
		[Phase.victory, [
			{ moment: 0.5, fur: Fur.black, act: Act.walk, span: 1.7 },
			{ moment: 0.8, fur: Fur.grey, act: Act.walk, span: 1.9 },
			{ moment: 1.2, fur: Fur.ginger, act: Act.walk, span: 1.4 },
			{ moment: 3.2, fur: Fur.grey, act: Act.bow, span: null },
			{ moment: 3.6, fur: Fur.black, act: Act.bow, span: null },
			{ moment: 4.7, fur: Fur.ginger, act: Act.bow, span: null },
			{ moment: 6.4, fur: Fur.ginger, act: Act.gift, span: null },
		]],
		[Phase.truce, [
			{ moment: 0.2, fur: Fur.black, act: Act.walk, span: 0.9 },
			{ moment: 0.7, fur: Fur.grey, act: Act.walk, span: 1.9 },
			{ moment: 2.4, fur: Fur.ginger, act: Act.walk, span: 1.6 },
		]],
	]);
	#random: Random;
	#field: Field;
	#round: number;
	#rivals: Rival[];
	#shelter: Shelter = new Shelter();
	#balls: Ball[] = [];
	#giant: Ball | null = null;
	#incidents: Incident[] = [];
	#phase: Phase = Phase.intro;
	#time: number = 0;
	#ease: number = 0;
	#gap: number = 0;
	#quiet: number = 0;
	// Not simplified: counting the passed #doubts from #quiet costs 0.45 µs per update instead of 0.26
	#doubt: number = 0;
	#moon: number = 0;
	#step: number = 0;

	constructor(random: Random, field: Field, round: number) {
		this.#random = random;
		this.#field = field;
		this.#round = round;
		this.#rivals = Object.values(Fur).map(fur => new Rival(fur, field.camp(fur)));
	}

	get field(): Field {
		return this.#field;
	}

	get rivals(): readonly Rival[] {
		return this.#rivals;
	}

	get wall(): Wall {
		return this.#shelter.wall;
	}

	get balls(): readonly Ball[] {
		return this.#balls;
	}

	get giant(): Ball | null {
		return this.#giant;
	}

	get phase(): Phase {
		return this.#phase;
	}

	get time(): number {
		return this.#time;
	}

	get snow(): number {
		return this.#shelter.snow;
	}

	get ducked(): boolean {
		return this.#shelter.ducked;
	}

	set ducked(value: boolean) {
		this.#shelter.ducked = value;
	}

	get ease(): number {
		return this.#ease;
	}

	get doubt(): number {
		return this.#doubt;
	}

	get dazzled(): boolean {
		return this.#moon > 0;
	}

	get settled(): boolean {
		const phase = this.#phase;
		const time = this.#time;
		if (phase === Phase.victory) return time > 7.6;
		return phase === Phase.truce && time > 6;
	}

	rival(fur: Fur): Rival {
		return ReferenceError.suppress(this.#rivals.find(rival => rival.fur === fur), `The ${fur} cat is not in the fight`);
	}

	get #awake(): Rival[] {
		return this.#rivals.filter(rival => !rival.beaten);
	}

	arrange(field: Field): void {
		const before = this.#field;
		this.#field = field;
		this.#balls = [];
		for (const rival of this.#rivals) rival.settle(before, field);
		if (this.#giant !== null) this.#bounce(this.#giant.spot);
	}

	#tell(beat: Beat, spot: Spot, fur: Fur | null): void {
		this.#incidents.push(new Incident(beat, spot, fur));
	}

	#enter(phase: Phase): void {
		for (const { spot, owner } of this.#balls) this.#tell(Beat.burst, spot, owner);
		this.#balls = [];
		this.#phase = phase;
		this.#time = 0;
		this.#step = 0;
	}

	toss(from: Point, to: Point): void {
		const phase = this.#phase;
		const field = this.#field;
		if (phase === Phase.giant) return this.#hurl();
		if (phase === Phase.intro) this.#start();
		if (this.#phase !== Phase.fight) return;
		if (this.#doubt > 0) {
			this.#doubt = 0;
			this.#tell(Beat.alarm, field.visit, null);
			this.#recall(Act.flinch);
		}
		this.#quiet = 0;
		const span = 0.34 + hypot(to.x - from.x, to.y - from.y) * 0.0007;
		this.#balls.push(new Ball({ owner: null, from: new Spot(from.x, from.y, 1.1), to: field.aim(to), radius: 9, span, spent: false }));
	}

	#start(): void {
		this.#enter(Phase.fight);
		this.#shelter.snow = 0;
		this.#quiet = 0;
		this.#doubt = 0;
		this.#gap = 0.4;
		for (const rival of this.#awake) rival.hide(this.#random, 0);
	}

	#recall(act: Act): void {
		for (const rival of this.#awake) {
			if (!rival.home) rival.go(rival.camp.post, 0.7);
			rival.do(act);
		}
	}

	update(seconds: number): Incident[] {
		const time = this.#time + seconds;
		this.#time = time;
		this.#moon -= seconds;
		this.#shelter.wall.update(seconds);
		switch (this.#phase) {
		case Phase.intro:
			this.#play();
			if (time > 3) this.#start();
			break;
		case Phase.fight:
			this.#battle(seconds);
			break;
		case Phase.covered:
			if (time > 3.6) this.#enter(Phase.giant);
			break;
		case Phase.giant:
			if (time > 4) this.#hurl();
			break;
		case Phase.roll:
			this.#roll(seconds);
			break;
		default: this.#play();
		}
		for (const rival of this.#rivals) {
			if (rival.update(seconds)) this.#next(rival);
		}
		return this.#incidents.splice(0);
	}

	#play(): void {
		const phase = this.#phase;
		const cue = CatFight.#scripts.get(phase)?.at(this.#step);
		if (cue === undefined || this.#time < cue.moment) return;
		this.#step++;
		const { fur, act, span } = cue;
		const rival = this.rival(fur);
		const { line, nest } = rival.camp;
		if (act === Act.gift) this.#tell(Beat.gift, line, fur);
		if (span === null) return rival.do(act);
		rival.go(phase === Phase.victory ? line : nest, span);
		rival.do(act, span);
	}

	#battle(seconds: number): void {
		const rivals = this.#rivals;
		this.#gap -= seconds;
		this.#shelter.thaw(seconds);
		for (const rival of rivals) {
			if (!rival.fir?.update(seconds) || rival.beaten) continue;
			rival.bury();
			this.#tell(rival.beaten ? Beat.surrender : Beat.buried, rival.camp.post, rival.fur);
		}
		this.#fly(seconds);
		if (this.#phase !== Phase.fight) return;
		if (rivals.every(rival => rival.act === Act.asleep)) return this.#enter(Phase.victory);
		if (rivals.every(rival => rival.beaten)) return;
		this.#quiet += seconds;
		if (this.#quiet >= CatFight.#doubts[this.#doubt]) this.#wonder();
	}

	#wonder(): void {
		const doubt = this.#doubt + 1;
		this.#doubt = doubt;
		if (doubt === CatFight.#doubts.length) return this.#enter(Phase.truce);
		const awake = this.#awake;
		const [scout] = awake;
		this.#tell(Beat.doubt, scout.spot, scout.fur);
		if (doubt === 1) {
			for (const rival of awake) rival.do(Act.puzzled);
			return;
		}
		if (doubt === 2) return scout.do(Act.peer);
		const guest = awake[awake.length - 1];
		guest.go(this.#field.visit, 1.5);
		guest.do(Act.walk, 1.5);
	}

	#fly(seconds: number): void {
		const moon = this.#field.moon;
		for (const ball of this.#balls) {
			ball.update(seconds);
			if (ball.owner === null && ball.part >= 0.4 && moon.distance(ball.to) < 40) this.#moon = 1.5;
		}
		this.#collide();
		const balls = this.#balls;
		this.#balls = balls.filter(ball => !ball.landed);
		for (const ball of balls) {
			if (this.#phase !== Phase.fight) return;
			if (!ball.landed || ball.spent) continue;
			if (ball.owner === null) this.#land(ball.to);
			else this.#reach(ball, ball.owner);
		}
	}

	#collide(): void {
		const balls = this.#balls;
		for (const mine of balls) {
			if (mine.owner !== null) continue;
			const other = balls.find(ball => ball.owner !== null && !ball.spent && ball.touches(mine));
			if (other === undefined) continue;
			this.#tell(Beat.burst, mine.spot.toward(other.spot, 0.5), other.owner);
			this.#balls = balls.filter(ball => ball !== mine && ball !== other);
			return;
		}
	}

	#land(to: Spot): void {
		const { moon, horizon } = this.#field;
		if (moon.distance(to) < 40) return this.#tell(Beat.moon, to, null);
		const rivals = this.#rivals;
		for (const rival of rivals) {
			const beat = rival.meet(to);
			if (beat === null) continue;
			this.#tell(beat, to, rival.fur);
			if (beat !== Beat.miss) return;
		}
		for (const { fir, fur } of rivals) {
			if (fir === null || !fir.covers(to)) continue;
			return this.#tell(fir.shed() ? Beat.fir : Beat.bare, to, fur);
		}
		this.#tell(to.y < horizon ? Beat.sky : Beat.snow, to, null);
	}

	#reach(ball: Ball, fur: Fur): void {
		const { to } = ball;
		const shelter = this.#shelter;
		const beat = shelter.meet(this.#field.girl.inside(to), this.rival(fur).character.force);
		if (beat === Beat.covered) return this.#cover(to, fur);
		if (beat !== null) this.#tell(beat, to, fur);
		if (beat === Beat.shield || beat === Beat.hurt) return;
		this.#balls.push(new Ball({ owner: fur, from: to, to: new Spot(to.x + (to.x - ball.spot.x) - 46, to.y + 260, 2.1), radius: ball.radius / to.scale, span: 0.42, spent: true }));
	}

	#cover(to: Spot, fur: Fur): void {
		this.#enter(Phase.covered);
		this.#tell(Beat.covered, to, fur);
		this.#ease = min(3, this.#ease + 1);
		this.#recall(Act.cheer);
	}

	#hurl(): void {
		this.#enter(Phase.roll);
		this.#bounce(this.#field.girl.outside({ x: 0, y: -250 }));
	}

	#bounce(from: Spot): void {
		const { moon } = this.#field;
		const victim = this.#rivals.at(this.#step);
		const to = victim?.spot ?? new Spot(moon.x, moon.y, 0.12);
		this.#giant = new Ball({ owner: null, from, to, radius: 58, span: victim === undefined ? 0.9 : 0.62, spent: false });
	}

	#roll(seconds: number): void {
		const giant = this.#giant;
		if (giant === null) {
			if (this.#time >= 1.7) this.#start();
			return;
		}
		giant.update(seconds);
		const victim = this.#rivals.at(this.#step);
		if (victim === undefined && giant.part > 0.55) this.#moon = 2;
		if (!giant.landed) return;
		if (victim !== undefined) {
			victim.flatten();
			this.#tell(Beat.flat, victim.spot, victim.fur);
			this.#step++;
			return this.#bounce(giant.to);
		}
		this.#tell(Beat.moon, giant.to, null);
		this.#giant = null;
		this.#moon = 0;
		this.#time = 0;
	}

	#next(rival: Rival): void {
		const random = this.#random;
		const ease = this.#ease;
		const fighting = this.#phase === Phase.fight;
		const { act, beaten } = rival;
		if (act === Act.walk) return rival.do(this.#arrive(rival));
		if (act === Act.surrender) {
			rival.go(rival.camp.bed, 0.6);
			return rival.do(Act.asleep);
		}
		if (act === Act.bow || act === Act.gift) return rival.do(Act.sit);
		if (beaten) return rival.do(rival.home ? Act.surrender : Act.asleep);
		if (act === Act.peek && fighting && this.#gap <= 0 && !this.#rivals.some(rival => rival.act === Act.wind)) return rival.prepare();
		if (act === Act.hidden) return rival.do(fighting ? Act.peek : Act.hidden, 0.55);
		if (act === Act.wind) {
			this.#gap = 0.35 + ease * 0.25;
			this.#balls.push(rival.throw(random, this.#field.girl.outside(this.#shelter.chest), ease));
			return this.#tell(Beat.throw, rival.spot, rival.fur);
		}
		if (act === Act.throw && this.#round > 1 && random.boolean(0.22)) return rival.do(Act.hope);
		if (this.#doubt > 0) return rival.do(Act.puzzled);
		rival.hide(random, ease);
	}

	#arrive(rival: Rival): Act {
		const phase = this.#phase;
		if (phase === Phase.victory) return Act.sit;
		if (phase === Phase.truce) return Act.purr;
		return rival.home ? Act.hidden : Act.sniff;
	}
}
//#endregion
