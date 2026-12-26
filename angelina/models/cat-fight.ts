"use strict";

import "adaptive-extender/core";
import { type Random } from "adaptive-extender/core";

const { abs, hypot, max, min, exp, sign, trunc, round } = Math;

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
	static tall: Field = new Field(new Spot(88, 616, 0.85), new Spot(104, 128, 1), new Map([
		[Fur.ginger, { post: new Spot(252, 456, 1.12), fir: null, bed: new Spot(298, 474, 1.12), line: new Spot(216, 606, 1.14), nest: new Spot(171, 584, 1.22) }],
		[Fur.grey, { post: new Spot(92, 378, 0.98), fir: new Spot(52, 370, 1.55), bed: new Spot(158, 394, 0.98), line: new Spot(294, 602, 1.08), nest: new Spot(42, 557, 0.98) }],
		[Fur.black, { post: new Spot(276, 318, 0.86), fir: new Spot(312, 310, 1.35), bed: new Spot(218, 332, 0.86), line: new Spot(364, 608, 1.12), nest: new Spot(226, 626, 1.22) }],
	]));
	static wide: Field = new Field(new Spot(104, 346, 0.82), new Spot(236, 74, 1), new Map([
		[Fur.ginger, { post: new Spot(318, 284, 1.05), fir: null, bed: new Spot(384, 300, 1.05), line: new Spot(262, 336, 1.14), nest: new Spot(184, 314, 1.17) }],
		[Fur.grey, { post: new Spot(456, 236, 0.94), fir: new Spot(484, 228, 1.4), bed: new Spot(394, 252, 0.94), line: new Spot(346, 326, 1.12), nest: new Spot(58, 289, 0.95) }],
		[Fur.black, { post: new Spot(572, 200, 0.84), fir: new Spot(604, 192, 1.2), bed: new Spot(514, 212, 0.84), line: new Spot(426, 340, 1.12), nest: new Spot(250, 350, 1.22) }],
	]));
	#girl: Spot;
	#moon: Spot;
	#camps: ReadonlyMap<Fur, Camp>;

	constructor(girl: Spot, moon: Spot, camps: ReadonlyMap<Fur, Camp>) {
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
		const camp = this.#camps.get(fur);
		if (camp === undefined) throw new ReferenceError(`No camp for the ${fur} cat`);
		return camp;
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

	get from(): Spot {
		return this.#from;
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
		const from = this.#from;
		const to = this.#to;
		const { part } = this;
		const { x, y, scale } = from.toward(to, part);
		const height = this.#spent ? 0 : 26 + hypot(to.x - from.x, to.y - from.y) * 0.22;
		return new Spot(x, y - 4 * height * part * (1 - part), scale);
	}

	get radius(): number {
		return this.#radius * this.spot.scale;
	}

	touches(ball: Ball): boolean {
		const { x, y } = this.spot;
		const { spot } = ball;
		return hypot(spot.x - x, spot.y - y) < this.radius + ball.radius + 3;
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
		this.#bare -= seconds;
		const fall = this.#fall;
		this.#fall = max(0, fall - seconds);
		return fall > 0 && this.#fall === 0;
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

export enum Zone {
	head = "head",
	body = "body",
	wall = "wall",
	near = "near",
	far = "far",
	away = "away",
}

interface Character {
	wind: number;
	flight: number;
	radius: number;
	error: number;
	rest: number;
	force: number;
	hand: Point;
}

export class Rival {
	static #characters: ReadonlyMap<Fur, Character> = new Map([
		[Fur.ginger, { wind: 1.15, flight: 0.95, radius: 8.5, error: 34, rest: 1.3, force: 0.4, hand: { x: 26, y: -96 } }],
		[Fur.grey, { wind: 1.7, flight: 1.6, radius: 19, error: 26, rest: 2.2, force: 0.8, hand: { x: 0, y: -132 } }],
		[Fur.black, { wind: 0.6, flight: 0.62, radius: 6.5, error: 44, rest: 1.8, force: 0.28, hand: { x: 24, y: -86 } }],
	]);
	static #spans: ReadonlyMap<Act, number> = new Map([
		[Act.reveal, 1.9],
		[Act.peek, 0.5],
		[Act.throw, 0.7],
		[Act.capped, 1.9],
		[Act.knocked, 1.4],
		[Act.dizzy, 2.8],
		[Act.buried, 2.2],
		[Act.laugh, 1.3],
		[Act.flinch, 0.9],
		[Act.hope, 2.6],
		[Act.flat, 2.1],
		[Act.surrender, 1.7],
		[Act.mercy, 1.2],
		[Act.bow, 1.6],
		[Act.gift, 1.6],
	]);
	static #heights: ReadonlyMap<Act, number> = new Map([
		[Act.hidden, 0],
		[Act.knocked, 0.3],
		[Act.buried, 0.55],
		[Act.flinch, 0.12],
		[Act.asleep, 0.5],
		[Act.mercy, 0.5],
		[Act.walk, 0.5],
		[Act.sniff, 0.4],
		[Act.bow, 0.5],
		[Act.gift, 0.5],
		[Act.sit, 0.5],
		[Act.purr, 0.5],
	]);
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
		const from = this.#from;
		const to = this.#to;
		return max(1, round(hypot(to.x - from.x, to.y - from.y) / 95));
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
		if (!this.moving) return 0;
		const trip = this.#trip * this.#hops;
		return max(0, (trip - trunc(trip) - 0.2) / 0.8);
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

	get #character(): Character {
		const fur = this.#fur;
		const character = Rival.#characters.get(fur);
		if (character === undefined) throw new ReferenceError(`No character for the ${fur} cat`);
		return character;
	}

	settle(camp: Camp): void {
		const { post, bed, line, nest } = this.#camp;
		const to = this.#to;
		const spots: ReadonlyMap<Spot, Spot> = new Map([[post, camp.post], [bed, camp.bed], [line, camp.line], [nest, camp.nest]]);
		this.#camp = camp;
		const spot = spots.get(to) ?? camp.post;
		this.#to = spot;
		this.#from = spot;
		this.#trip = 1;
		const { fir } = camp;
		this.#fir = fir === null ? null : new Fir(fir);
	}

	do(act: Act): void;
	do(act: Act, span: number): void;
	do(act: Act, span: number = Rival.#spans.get(act) ?? 0): void {
		this.#act = act;
		this.#span = span;
		this.#time = 0;
	}

	hide(random: Random, ease: number): void {
		this.do(Act.hidden, this.#character.rest * random.number(0.6, 1.4) * (1 + ease * 0.2));
	}

	prepare(): void {
		this.do(Act.wind, this.#character.wind);
	}

	throw(random: Random, target: Point, ease: number): Ball {
		const { flight, radius, error, hand } = this.#character;
		const spread = error * (1 + ease * 0.45);
		const from = this.spot.outside(hand);
		const to = new Spot(target.x + random.number(-spread, spread), target.y + random.number(-spread, spread), 1.3);
		this.do(Act.throw);
		return new Ball({ owner: this.#fur, from, to, radius, span: flight, spent: false });
	}

	get force(): number {
		return this.#character.force;
	}

	go(spot: Spot, span: number): void {
		this.#from = this.spot;
		this.#to = spot;
		this.#trip = 0;
		this.#road = span;
	}

	strike(point: Point): Zone {
		if (this.home) {
			const { x, y } = this.#camp.post.inside(point);
			if (this.#wall.stops({ x, y })) return Zone.wall;
		}
		const { x, y } = this.spot.inside(point);
		const act = this.#act;
		if (act === Act.asleep || act === Act.mercy) return abs(x) < 46 && y < 8 && y > -44 ? Zone.body : Zone.away;
		const rise = this.#rise;
		const distance = hypot(x, y + 30 + 48 * rise);
		if (distance < 31) return Zone.head;
		if (abs(x) < 32 && y < 6 && y > -14 - 48 * rise) return Zone.body;
		if (distance < 46) return Zone.near;
		if (distance < 84) return Zone.far;
		return Zone.away;
	}

	suffer(zone: Zone): void {
		const hits = this.#hits;
		this.#hits = min(5, hits + 1);
		this.#streak = this.#pause < 2.4 ? this.#streak + 1 : 1;
		this.#pause = 0;
		if (this.beaten) return this.do(Act.surrender);
		if (this.#streak >= 3) {
			this.#streak = 0;
			return this.do(Act.dizzy);
		}
		this.do(zone === Zone.head ? Act.capped : Act.knocked);
	}

	bury(): void {
		if (this.beaten || !this.home) return;
		this.suffer(Zone.head);
		if (this.beaten) return;
		this.do(Act.buried);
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
		const height = Rival.#heights.get(this.#act) ?? 1;
		this.#rise = rise + (height - rise) * (1 - exp(-12 * seconds));
		this.#wall.update(seconds);
		return span > 0 && before < span && this.#time >= span;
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

export class CatFight {
	static #limit: number = 4;
	static #doubts: readonly number[] = Object.freeze([4, 5.6, 6.8, 9.6]);
	#random: Random;
	#field: Field;
	#round: number;
	#rivals: Rival[];
	#wall: Wall = new Wall(108, 76);
	#balls: Ball[] = [];
	#giant: Ball | null = null;
	#victims: Rival[] = [];
	#incidents: Incident[] = [];
	#phase: Phase = Phase.intro;
	#time: number = 0;
	#snow: number = 0;
	#melt: number = 0;
	#ease: number = 0;
	#gap: number = 0;
	#quiet: number = 0;
	#doubt: number = 0;
	#moon: number = 0;
	#cues: number = 0;
	ducked: boolean = false;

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
		return this.#wall;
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
		return this.#snow;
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

	get #chest(): Spot {
		return this.#field.girl.outside({ x: 0, y: this.ducked ? -66 : -112 });
	}

	rival(fur: Fur): Rival {
		const rival = this.#rivals.find(rival => rival.fur === fur);
		if (rival === undefined) throw new ReferenceError(`The ${fur} cat is not in the fight`);
		return rival;
	}

	arrange(field: Field): void {
		this.#field = field;
		this.#balls = [];
		for (const rival of this.#rivals) rival.settle(field.camp(rival.fur));
	}

	#tell(beat: Beat, spot: Spot, fur: Fur | null): void {
		this.#incidents.push(new Incident(beat, spot, fur));
	}

	#enter(phase: Phase): void {
		this.#phase = phase;
		this.#time = 0;
		this.#cues = 0;
	}

	toss(from: Point, to: Point): void {
		switch (this.#phase) {
		case Phase.intro:
			this.#start();
			return this.#launch(from, to);
		case Phase.fight: return this.#launch(from, to);
		case Phase.giant: return this.#hurl();
		}
	}

	#launch(from: Point, to: Point): void {
		this.#quiet = 0;
		if (this.#doubt > 0) this.#scare();
		const span = 0.34 + hypot(to.x - from.x, to.y - from.y) * 0.0007;
		this.#balls.push(new Ball({ owner: null, from: new Spot(from.x, from.y, 1.1), to: this.#field.aim(to), radius: 9, span, spent: false }));
	}

	#start(): void {
		this.#enter(Phase.fight);
		this.#quiet = 0;
		this.#doubt = 0;
		this.#gap = 0.4;
		for (const rival of this.#rivals) {
			if (!rival.beaten) rival.hide(this.#random, 0);
		}
	}

	#scare(): void {
		this.#doubt = 0;
		this.#tell(Beat.alarm, this.#field.visit, null);
		for (const rival of this.#rivals) {
			if (rival.beaten) continue;
			if (!rival.home) rival.go(rival.camp.post, 0.7);
			rival.do(Act.flinch);
		}
	}

	update(seconds: number): Incident[] {
		this.#time += seconds;
		this.#moon = max(0, this.#moon - seconds);
		this.#wall.update(seconds);
		switch (this.#phase) {
		case Phase.intro:
			this.#introduce();
			break;
		case Phase.fight:
			this.#battle(seconds);
			break;
		case Phase.covered:
			if (this.#time > 3.6) this.#enter(Phase.giant);
			break;
		case Phase.giant:
			if (this.#time > 4) this.#hurl();
			break;
		case Phase.roll:
			this.#roll(seconds);
			break;
		case Phase.victory:
			this.#celebrate();
			break;
		case Phase.truce:
			this.#befriend();
			break;
		}
		for (const rival of this.#rivals) {
			if (rival.update(seconds)) this.#next(rival);
		}
		const incidents = this.#incidents;
		this.#incidents = [];
		return incidents;
	}

	#cue(moment: number): boolean {
		if (this.#time < moment) return false;
		this.#cues++;
		return true;
	}

	#introduce(): void {
		const rivals = this.#rivals;
		const cues = this.#cues;
		if (cues < rivals.length) {
			if (this.#cue(0.5 + cues * 0.45)) rivals[cues].do(Act.reveal);
			return;
		}
		if (this.#time > 3) this.#start();
	}

	#battle(seconds: number): void {
		const rivals = this.#rivals;
		this.#gap = max(0, this.#gap - seconds);
		this.#melt += seconds;
		if (this.#melt > 7) {
			this.#melt = 0;
			this.#snow = max(0, this.#snow - 1);
		}
		for (const rival of rivals) {
			if (rival.fir === null || !rival.fir.update(seconds)) continue;
			rival.bury();
			this.#tell(rival.beaten ? Beat.surrender : Beat.buried, rival.camp.post, rival.fur);
		}
		this.#fly(seconds);
		if (this.#phase !== Phase.fight) return;
		if (rivals.every(rival => rival.beaten && rival.act === Act.asleep)) return this.#win();
		if (rivals.every(rival => rival.beaten)) return;
		this.#quiet += seconds;
		const doubts = CatFight.#doubts;
		const doubt = this.#doubt;
		if (this.#quiet < doubts[doubt]) return;
		this.#doubt = doubt + 1;
		if (doubt + 1 === doubts.length) return this.#forgive();
		this.#wonder();
	}

	#wonder(): void {
		const doubt = this.#doubt;
		const awake = this.#rivals.filter(rival => !rival.beaten);
		this.#tell(Beat.doubt, awake[0].spot, awake[0].fur);
		if (doubt === 1) {
			for (const rival of awake) rival.do(Act.puzzled);
			return;
		}
		if (doubt === 2) return awake[0].do(Act.peer);
		const guest = awake[awake.length - 1];
		guest.go(this.#field.visit, 1.5);
		guest.do(Act.walk, 1.5);
	}

	#forgive(): void {
		this.#clear();
		this.#enter(Phase.truce);
	}

	#win(): void {
		this.#clear();
		this.#enter(Phase.victory);
	}

	#clear(): void {
		for (const { spot, owner } of this.#balls) this.#tell(Beat.burst, spot, owner);
		this.#balls = [];
	}

	#fly(seconds: number): void {
		const moon = this.#field.moon;
		for (const ball of this.#balls) {
			ball.update(seconds);
			if (ball.owner !== null || ball.part < 0.4) continue;
			if (hypot(ball.to.x - moon.x, ball.to.y - moon.y) < 40) this.#moon = 1.5;
		}
		this.#collide();
		const balls = this.#balls;
		const landed = balls.filter(ball => ball.landed);
		this.#balls = balls.filter(ball => !ball.landed);
		for (const ball of landed) {
			if (this.#phase !== Phase.fight) return;
			if (ball.spent) continue;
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
		if (hypot(to.x - moon.x, to.y - moon.y) < 40) return this.#tell(Beat.moon, to, null);
		const rivals = this.#rivals;
		if (rivals.some(rival => this.#answer(rival, to))) return;
		for (const { fir, fur } of rivals) {
			if (fir === null || !fir.covers(to)) continue;
			return this.#tell(fir.shed() ? Beat.fir : Beat.bare, to, fur);
		}
		this.#tell(to.y < horizon ? Beat.sky : Beat.snow, to, null);
	}

	#answer(rival: Rival, to: Spot): boolean {
		const zone = rival.strike(to);
		const { fur, beaten, act } = rival;
		switch (zone) {
		case Zone.head:
		case Zone.body:
			if (beaten) {
				if (act === Act.asleep) rival.do(Act.mercy);
				this.#tell(Beat.mercy, to, fur);
				return true;
			}
			rival.suffer(zone);
			this.#tell(rival.beaten ? Beat.surrender : this.#name(rival, zone), to, fur);
			return true;
		case Zone.wall:
			rival.wall.hit(rival.camp.post.inside(to).x, 0.42);
			this.#tell(Beat.wall, to, fur);
			if (act === Act.hidden) rival.do(Act.flinch);
			return true;
		case Zone.near:
		case Zone.far:
			if (act !== Act.peek && act !== Act.throw && act !== Act.hope && act !== Act.laugh) return false;
			rival.do(zone === Zone.near ? Act.flinch : Act.laugh);
			this.#tell(Beat.miss, to, fur);
			return false;
		}
		return false;
	}

	#name(rival: Rival, zone: Zone): Beat {
		if (rival.act === Act.dizzy) return Beat.dizzy;
		return zone === Zone.head ? Beat.head : Beat.body;
	}

	#reach(ball: Ball, fur: Fur): void {
		const { girl } = this.#field;
		const { to } = ball;
		const { x, y } = girl.inside(to);
		const wall = this.#wall;
		const { force } = this.rival(fur);
		if (wall.stops({ x, y })) {
			wall.hit(x, force);
			return this.#tell(Beat.shield, to, fur);
		}
		const deep = this.ducked ? 84 : 0;
		const caught = hypot(x, y + 151 - deep) < 44 || (abs(x) < 34 && y > -125 + deep);
		if (caught && (!this.ducked || wall.crest(x) < 34)) return this.#hurt(to, fur);
		this.#balls.push(new Ball({ owner: fur, from: to, to: new Spot(to.x + (to.x - ball.spot.x) - 46, to.y + 260, 2.1), radius: ball.radius / to.scale, span: 0.42, spent: true }));
		if (this.ducked && caught) this.#tell(Beat.dodge, to, fur);
	}

	#hurt(to: Spot, fur: Fur): void {
		this.#snow++;
		this.#melt = 0;
		if (this.#snow < CatFight.#limit) return this.#tell(Beat.hurt, to, fur);
		this.#clear();
		this.#tell(Beat.covered, to, fur);
		this.#enter(Phase.covered);
		this.#ease = min(3, this.#ease + 1);
		for (const rival of this.#rivals) {
			if (rival.beaten) continue;
			if (!rival.home) rival.go(rival.camp.post, 0.7);
			rival.do(Act.cheer, 7.6);
		}
	}

	#hurl(): void {
		this.#enter(Phase.roll);
		this.#victims = [...this.#rivals];
		this.#bounce(this.#field.girl.outside({ x: 0, y: -250 }));
	}

	#bounce(from: Spot): void {
		const { moon } = this.#field;
		const victim = this.#victims.at(0);
		const to = victim === undefined ? new Spot(moon.x, moon.y, 0.12) : victim.spot;
		this.#giant = new Ball({ owner: null, from, to, radius: 58, span: victim === undefined ? 0.9 : 0.62, spent: false });
	}

	#roll(seconds: number): void {
		const victims = this.#victims;
		const giant = this.#giant;
		if (giant === null) {
			if (this.#time < 1.7) return;
			this.#snow = 0;
			this.#start();
			return;
		}
		giant.update(seconds);
		const victim = victims.shift();
		if (victim === undefined) {
			if (giant.part > 0.55) this.#moon = 2;
			if (!giant.landed) return;
			this.#tell(Beat.moon, giant.to, null);
			this.#giant = null;
			this.#moon = 0;
			this.#time = 0;
			return;
		}
		if (!giant.landed) {
			victims.unshift(victim);
			return;
		}
		victim.flatten();
		this.#tell(Beat.flat, victim.spot, victim.fur);
		this.#bounce(giant.to);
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
		if (act === Act.peek && fighting && this.#gap === 0 && !this.#rivals.some(rival => rival.act === Act.wind)) return rival.prepare();
		if (act === Act.hidden) return rival.do(fighting ? Act.peek : Act.hidden, 0.55);
		if (act === Act.wind) {
			this.#gap = 0.35 + ease * 0.25;
			this.#balls.push(rival.throw(random, this.#chest, ease));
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

	#send(fur: Fur, spot: Spot, span: number): void {
		const rival = this.rival(fur);
		rival.go(spot, span);
		rival.do(Act.walk, span);
	}

	#celebrate(): void {
		const { ginger, grey, black } = Fur;
		const field = this.#field;
		switch (this.#cues) {
		case 0: return void (this.#cue(0.5) && this.#send(black, field.camp(black).line, 1.7));
		case 1: return void (this.#cue(0.8) && this.#send(grey, field.camp(grey).line, 1.9));
		case 2: return void (this.#cue(1.2) && this.#send(ginger, field.camp(ginger).line, 1.4));
		case 3: return void (this.#cue(3.2) && this.rival(grey).do(Act.bow));
		case 4: return void (this.#cue(3.6) && this.rival(black).do(Act.bow));
		case 5: return void (this.#cue(4.7) && this.rival(ginger).do(Act.bow));
		case 6:
			if (!this.#cue(6.4)) return;
			this.rival(ginger).do(Act.gift);
			return this.#tell(Beat.gift, field.camp(ginger).line, ginger);
		}
	}

	#befriend(): void {
		const { ginger, grey, black } = Fur;
		const field = this.#field;
		switch (this.#cues) {
		case 0: return void (this.#cue(0.2) && this.#send(black, field.camp(black).nest, 0.9));
		case 1: return void (this.#cue(0.7) && this.#send(grey, field.camp(grey).nest, 1.9));
		case 2: return void (this.#cue(2.4) && this.#send(ginger, field.camp(ginger).nest, 1.6));
		}
	}
}
//#endregion
