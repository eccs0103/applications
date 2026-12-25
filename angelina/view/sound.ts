"use strict";

import "adaptive-extender/web";
import { Random } from "adaptive-extender/web";

const { max, min } = Math;
const random = Random.global;

//#region Voice
interface Strike {
	pitch: number;
	glide: number;
	start: number;
	attack: number;
	hold: number;
	length: number;
	level: number;
	shape: OscillatorType;
}

interface Breath {
	filter: BiquadFilterType;
	pitch: number;
	middle: number;
	glide: number;
	focus: number;
	start: number;
	attack: number;
	hold: number;
	length: number;
	level: number;
	tremble: number;
}

interface Vowel {
	low: number;
	high: number;
}

interface Phrase {
	pitches: readonly number[];
	vowels: readonly Vowel[];
	start: number;
	length: number;
	level: number;
	breath: number;
}

interface Span {
	time: number;
	length: number;
}

interface Curve {
	attack: number;
	hold: number;
	level: number;
}

class Voice extends EventTarget {
	#context: AudioContext;
	#gain: GainNode;
	#noise: AudioBuffer;
	#time: number;
	#tune: number = random.number(0.965, 1.035);
	#sources: Set<AudioScheduledSourceNode> = new Set();

	constructor(context: AudioContext, output: AudioNode, noise: AudioBuffer) {
		super();
		this.#context = context;
		this.#noise = noise;
		this.#time = context.currentTime + 0.012;
		const gain = new GainNode(context, { gain: random.number(0.85, 1) });
		gain.connect(output);
		this.#gain = gain;
	}

	stop(): void {
		const { currentTime } = this.#context;
		const { gain } = this.#gain;
		gain.setTargetAtTime(0, currentTime, 0.015);
		for (const source of this.#sources) source.stop(currentTime + 0.09);
	}

	strike(options: Partial<Strike>): void {
		const { pitch = 440, glide = pitch, start = 0, attack = 0.004, hold = 0, length = 0.2, level = 0.2, shape = "sine" } = options;
		const context = this.#context;
		const time = this.#time + start;
		const tune = this.#tune;
		const oscillator = new OscillatorNode(context, { type: shape, frequency: pitch * tune });
		const { frequency } = oscillator;
		frequency.setValueAtTime(pitch * tune, time);
		frequency.exponentialRampToValueAtTime(glide * tune, time + length);
		oscillator.connect(this.#envelope(time, length, { attack, hold, level }));
		this.#run(oscillator, time, length);
	}

	breathe(options: Partial<Breath>): void {
		const { filter = "bandpass", pitch = 1000, middle = pitch, glide = middle, focus = 1, start = 0, attack = 0.01, hold = 0, length = 0.2, level = 0.2, tremble = 0 } = options;
		const context = this.#context;
		const time = this.#time + start;
		const tune = this.#tune;
		const source = new AudioBufferSourceNode(context, { buffer: this.#noise, loop: true, playbackRate: random.number(0.9, 1.1) });
		const biquad = new BiquadFilterNode(context, { type: filter, frequency: pitch * tune, Q: focus });
		const { frequency } = biquad;
		frequency.setValueAtTime(pitch * tune, time);
		frequency.exponentialRampToValueAtTime(middle * tune, time + length * 0.45);
		frequency.exponentialRampToValueAtTime(glide * tune, time + length);
		source.connect(biquad);
		const envelope = this.#envelope(time, length, { attack, hold, level });
		if (tremble > 0) biquad.connect(this.#tremble(time, length, tremble)).connect(envelope);
		else biquad.connect(envelope);
		this.#run(source, time, length);
	}

	sing(options: Partial<Phrase>): void {
		const { pitches = [440], vowels = [{ low: 700, high: 1200 }], start = 0, length = 0.4, level = 0.2, breath = 0.1 } = options;
		const context = this.#context;
		const time = this.#time + start;
		const tune = this.#tune;
		const oscillator = new OscillatorNode(context, { type: "sawtooth", frequency: pitches[0] * tune });
		Voice.#glide(oscillator.frequency, pitches.map(pitch => pitch * tune), { time, length });
		const envelope = this.#envelope(time, length, { attack: min(0.09, length * 0.25), hold: length * 0.6, level });
		const low = new BiquadFilterNode(context, { type: "bandpass", frequency: vowels[0].low, Q: 5 });
		const high = new BiquadFilterNode(context, { type: "bandpass", frequency: vowels[0].high, Q: 8 });
		Voice.#glide(low.frequency, vowels.map(vowel => vowel.low), { time, length });
		Voice.#glide(high.frequency, vowels.map(vowel => vowel.high), { time, length });
		const soft = new GainNode(context, { gain: 0.45 });
		oscillator.connect(low).connect(envelope);
		oscillator.connect(high).connect(soft).connect(envelope);
		this.#run(oscillator, time, length);
		if (breath > 0) this.breathe({ pitch: vowels[0].high, focus: 1.5, start, attack: length * 0.3, hold: length * 0.6, length, level: level * breath });
	}

	static #glide(param: AudioParam, values: readonly number[], span: Span): void {
		const { time, length } = span;
		const [first] = values;
		param.setValueAtTime(first, time);
		for (let index = 1; index < values.length; index++) param.exponentialRampToValueAtTime(values[index], time + length * index / (values.length - 1));
	}

	#envelope(time: number, length: number, curve: Curve): GainNode {
		const { attack, hold, level } = curve;
		const node = new GainNode(this.#context, { gain: 0 });
		const { gain } = node;
		gain.setValueAtTime(0, time);
		gain.linearRampToValueAtTime(level, time + attack);
		if (hold > attack) gain.linearRampToValueAtTime(level * 0.85, time + hold);
		gain.exponentialRampToValueAtTime(level * 0.001, time + length);
		gain.linearRampToValueAtTime(0, time + length + 0.01);
		node.connect(this.#gain);
		return node;
	}

	#tremble(time: number, length: number, rate: number): GainNode {
		const context = this.#context;
		const node = new GainNode(context, { gain: 0.5 });
		const oscillator = new OscillatorNode(context, { frequency: rate });
		oscillator.connect(new GainNode(context, { gain: 0.5 })).connect(node.gain);
		this.#run(oscillator, time, length);
		return node;
	}

	#run(source: AudioScheduledSourceNode, time: number, length: number): void {
		const sources = this.#sources;
		sources.add(source);
		source.addEventListener("ended", (event) => {
			source.disconnect();
			sources.delete(source);
			if (sources.size > 0) return;
			this.#gain.disconnect();
			this.dispatchEvent(new Event("end"));
		});
		source.start(time);
		source.stop(time + length + 0.02);
	}
}
//#endregion

//#region Ambience
class Breeze {
	#context: AudioContext;
	#gain: GainNode;
	#filter: BiquadFilterNode;
	#strength: number = 0;
	#wait: number = 0;

	constructor(context: AudioContext, output: AudioNode, noise: AudioBuffer) {
		this.#context = context;
		const gain = new GainNode(context, { gain: 0 });
		const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 420, Q: 0.4 });
		filter.connect(gain).connect(output);
		for (const playbackRate of [0.53, 0.71, 0.97]) {
			const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true, playbackRate });
			source.connect(filter);
			source.start(0, random.number(noise.duration));
		}
		this.#gain = gain;
		this.#filter = filter;
	}

	update(seconds: number, strength: number): void {
		this.#wait -= seconds;
		const changed = strength !== this.#strength;
		if (this.#wait > 0 && !changed) return;
		this.#strength = strength;
		this.#wait = random.number(4, 9);
		const force = random.number(0.25, 1);
		const { currentTime } = this.#context;
		this.#gain.gain.setTargetAtTime(strength * force * 0.08, currentTime, changed ? 0.5 : 2);
		this.#filter.frequency.setTargetAtTime(280 + force * 420, currentTime, 2);
	}
}

class Track {
	static #path: string = "/music/frozen-veil.m4a";
	static #length: number = 6826598 / 48000;
	#context: AudioContext;
	#gain: GainNode;
	#strength: number = 0;
	#asked: boolean = false;

	constructor(context: AudioContext, output: AudioNode) {
		this.#context = context;
		const gain = new GainNode(context, { gain: 0 });
		gain.connect(output);
		this.#gain = gain;
	}

	update(strength: number): void {
		if (strength === this.#strength) return;
		this.#strength = strength;
		this.#fade();
		if (strength === 0 || this.#asked) return;
		this.#asked = true;
		void this.#load();
	}

	#fade(): void {
		this.#gain.gain.setTargetAtTime(this.#strength * 0.35, this.#context.currentTime, 0.8);
	}

	async #load(): Promise<void> {
		const context = this.#context;
		const gain = this.#gain;
		try {
			const response = await fetch(Track.#path);
			if (!response.ok) throw new Error(`Music request failed with status ${response.status}`);
			const buffer = await context.decodeAudioData(await response.arrayBuffer());
			// The file repeats its first second at the end: the encoder pads both edges with silence, so the loop must stay inside them.
			const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: 0.5, loopEnd: 0.5 + Track.#length });
			source.connect(gain);
			const { currentTime } = context;
			gain.gain.cancelScheduledValues(0);
			gain.gain.setValueAtTime(0, currentTime);
			this.#fade();
			source.start(currentTime, 0.5);
		} catch (reason) {
			console.error(`Failed cause:\n${Error.from(reason)}`);
		}
	}
}

export class Ambience {
	#breeze: Breeze | null = null;
	#track: Track | null = null;
	#still: number = 0;
	muted: boolean = false;
	wind: boolean = true;
	music: boolean = true;

	open(context: AudioContext, output: AudioNode, noise: AudioBuffer): void {
		this.#breeze = new Breeze(context, output, noise);
		this.#track = new Track(context, output);
	}

	calm(seconds: number): void {
		this.#still = seconds;
	}

	update(seconds: number, busy: boolean): void {
		this.#still = max(0, this.#still - seconds);
		let volume = busy ? 0.35 : 1;
		if (this.muted) volume = 0;
		const force = this.#still > 0 ? volume * 0.15 : volume;
		this.#breeze?.update(seconds, this.wind ? force : 0);
		this.#track?.update(this.music ? volume : 0);
	}
}
//#endregion

//#region Sound
export enum Tone {
	toss = "toss",
	splat = "splat",
	crunch = "crunch",
	knock = "knock",
	glass = "glass",
	creak = "creak",
	slide = "slide",
	puff = "puff",
	click = "click",
	chirp = "chirp",
	flutter = "flutter",
	hoot = "hoot",
	jingle = "jingle",
	sparkle = "sparkle",
	pop = "pop",
	merge = "merge",
	bell = "bell",
	yawn = "yawn",
	meow = "meow",
	hiss = "hiss",
	purr = "purr",
	giggle = "giggle",
	shiver = "shiver",
	cloth = "cloth",
	wave = "wave",
	trophy = "trophy",
	finale = "finale",
}

export class Sound {
	static #crowd: number = 16;
	static #scale: readonly number[] = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];
	#context: AudioContext | null = null;
	#output: AudioNode | null = null;
	#noise: AudioBuffer | null = null;
	#voices: Set<Voice> = new Set();
	#ambience: Ambience = new Ambience();
	#muted: boolean = false;

	constructor() {
		for (const type of ["pointerup", "keydown"]) document.addEventListener(type, event => this.#wake());
		document.addEventListener("visibilitychange", event => this.#doze());
	}

	get ambience(): Ambience {
		return this.#ambience;
	}

	get muted(): boolean {
		return this.#muted;
	}

	set muted(value: boolean) {
		this.#muted = value;
		this.#ambience.muted = value;
		if (!value) return;
		for (const voice of this.#voices) voice.stop();
	}

	play(tone: Tone): void;
	play(tone: Tone, pitch: number): void;
	play(tone: Tone, pitch: number = 1): void {
		if (this.#muted || !navigator.userActivation.hasBeenActive) return;
		const voice = this.#voice();
		if (voice === null) return;
		this.#perform(voice, tone, pitch);
	}

	#wake(): void {
		const context = this.#context;
		if (context === null || context.state === "running" || this.#muted || document.hidden) return;
		void context.resume();
	}

	#doze(): void {
		if (!document.hidden) return this.#wake();
		void this.#context?.suspend();
	}

	#voice(): Voice | null {
		const context = this.#context ?? this.#open();
		const output = this.#output;
		const noise = this.#noise;
		const voices = this.#voices;
		if (output === null || noise === null) return null;
		this.#wake();
		if (context.state !== "running" && voices.size > 0) return null;
		const [oldest] = voices;
		if (voices.size >= Sound.#crowd) {
			voices.delete(oldest);
			oldest.stop();
		}
		const voice = new Voice(context, output, noise);
		voices.add(voice);
		voice.addEventListener("end", event => voices.delete(voice));
		return voice;
	}

	#open(): AudioContext {
		const context = new AudioContext({ latencyHint: "interactive" });
		const { sampleRate, destination } = context;
		const master = new GainNode(context, { gain: 0.8 });
		const compressor = new DynamicsCompressorNode(context, { threshold: -16, knee: 14, ratio: 5, attack: 0.004, release: 0.2 });
		master.connect(compressor).connect(destination);
		const noise = new AudioBuffer({ length: sampleRate * 2, sampleRate });
		const samples = noise.getChannelData(0);
		for (let index = 0; index < samples.length; index++) samples[index] = random.number(-1, 1);
		this.#context = context;
		this.#output = master;
		this.#noise = noise;
		this.#ambience.open(context, master, noise);
		return context;
	}

	#perform(voice: Voice, tone: Tone, pitch: number): void {
		switch (tone) {
		case Tone.toss: return this.#toss(voice, pitch);
		case Tone.splat: return this.#splat(voice, pitch);
		case Tone.crunch: return this.#crunch(voice, pitch);
		case Tone.knock: return this.#knock(voice, pitch);
		case Tone.glass: return this.#glass(voice, pitch);
		case Tone.creak: return this.#creak(voice, pitch);
		case Tone.slide: return this.#slide(voice, pitch);
		case Tone.puff: return this.#puff(voice, pitch);
		case Tone.click: return this.#click(voice, pitch);
		case Tone.chirp: return this.#chirp(voice, pitch);
		case Tone.flutter: return this.#flutter(voice, pitch);
		case Tone.hoot: return this.#hoot(voice, pitch);
		case Tone.jingle: return this.#jingle(voice, pitch);
		case Tone.sparkle: return this.#sparkle(voice, pitch);
		case Tone.pop: return this.#pop(voice, pitch);
		case Tone.merge: return this.#merge(voice, pitch);
		case Tone.bell: return this.#bell(voice, pitch);
		case Tone.yawn: return this.#yawn(voice, pitch);
		case Tone.meow: return this.#meow(voice, pitch);
		case Tone.hiss: return this.#hiss(voice, pitch);
		case Tone.purr: return this.#purr(voice, pitch);
		case Tone.giggle: return this.#giggle(voice, pitch);
		case Tone.shiver: return this.#shiver(voice, pitch);
		case Tone.cloth: return this.#cloth(voice, pitch);
		case Tone.wave: return this.#wave(voice, pitch);
		case Tone.trophy: return this.#trophy(voice, pitch);
		case Tone.finale: return this.#finale(voice);
		default: throw new TypeError(`Invalid '${tone}' tone`);
		}
	}

	#toss(voice: Voice, pitch: number): void {
		voice.breathe({ pitch: 420 * pitch, middle: 1500 * pitch, glide: 620 * pitch, focus: 1.6, attack: 0.09, hold: 0.13, length: random.number(0.26, 0.34), level: 0.42 });
	}

	#splat(voice: Voice, pitch: number): void {
		voice.breathe({ filter: "lowpass", pitch: 2600 * pitch, middle: 900 * pitch, glide: 260, attack: 0.003, length: 0.17, level: 0.36 });
		voice.strike({ pitch: 150 * pitch, glide: 58, length: 0.13, level: 0.24 });
		for (let index = 0; index < 4; index++) voice.breathe({ pitch: random.number(1600, 3600), focus: 4, start: random.number(0.07, 0.26), length: 0.035, level: 0.16 });
	}

	#crunch(voice: Voice, pitch: number): void {
		const count = random.integer(5, 8);
		for (let index = 0; index < count; index++) voice.breathe({ pitch: random.number(900, 2400) * pitch, focus: 3.2, start: index * 0.026 + random.number(0, 0.018), attack: 0.002, length: random.number(0.03, 0.06), level: 0.95 - index * 0.06 });
		voice.breathe({ filter: "lowpass", pitch: 420, length: 0.16, level: 0.4 });
	}

	#knock(voice: Voice, pitch: number): void {
		const gap = random.number(0.15, 0.19);
		for (const [index, level] of [0.34, 0.27].entries()) {
			const start = index * gap;
			voice.strike({ pitch: 218 * pitch, glide: 150 * pitch, start, attack: 0.002, length: 0.12, level });
			voice.strike({ pitch: 512 * pitch, glide: 430 * pitch, start, attack: 0.001, length: 0.05, level: level * 0.4 });
			voice.breathe({ pitch: 1300, focus: 1.2, start, attack: 0.001, length: 0.02, level: level * 0.7 });
		}
	}

	#glass(voice: Voice, pitch: number): void {
		for (const [index, partial] of [1, 2.32, 3.86, 5.4].entries()) voice.strike({ pitch: 1180 * pitch * partial * random.number(0.99, 1.01), attack: 0.001, length: 0.62 / (index + 1), level: 0.15 / (index + 1) });
		voice.breathe({ filter: "highpass", pitch: 3800, attack: 0.001, length: 0.03, level: 0.1 });
	}

	#creak(voice: Voice, pitch: number): void {
		let start = 0;
		for (let index = 0; index < 17; index++) {
			const part = index / 16;
			voice.strike({ pitch: (420 + 300 * part) * pitch * random.number(0.95, 1.05), glide: 300 * pitch, start, attack: 0.001, length: 0.03, level: 0.26, shape: "triangle" });
			start += 0.044 - 0.026 * part + random.number(0, 0.008);
		}
	}

	#slide(voice: Voice, pitch: number): void {
		voice.breathe({ filter: "lowpass", pitch: 260 * pitch, middle: 760 * pitch, glide: 340 * pitch, attack: 0.2, hold: 0.52, length: 0.85, level: 0.36, tremble: 11 });
		voice.breathe({ pitch: 1500 * pitch, glide: 900 * pitch, focus: 0.8, attack: 0.24, hold: 0.5, length: 0.78, level: 0.08 });
	}

	#puff(voice: Voice, pitch: number): void {
		voice.breathe({ filter: "lowpass", pitch: 900 * pitch, glide: 210, attack: 0.05, hold: 0.1, length: 0.4, level: 0.4 });
	}

	#click(voice: Voice, pitch: number): void {
		voice.strike({ pitch: 1250 * pitch, glide: 820 * pitch, attack: 0.001, length: 0.045, level: 0.2 });
		voice.breathe({ pitch: 2600, focus: 2, attack: 0.001, length: 0.014, level: 0.16 });
	}

	#chirp(voice: Voice, pitch: number): void {
		const count = random.integer(2, 4);
		for (let index = 0; index < count; index++) {
			const start = index * random.number(0.1, 0.13);
			const top = random.number(2900, 3400) * pitch;
			voice.strike({ pitch: top * 0.72, glide: top, start, attack: 0.012, length: 0.055, level: 0.18 });
			voice.strike({ pitch: top, glide: top * 0.8, start: start + 0.045, attack: 0.008, length: 0.05, level: 0.14 });
		}
	}

	#flutter(voice: Voice, pitch: number): void {
		voice.breathe({ pitch: 760 * pitch, glide: 1200 * pitch, focus: 0.9, attack: 0.05, hold: 0.4, length: 0.7, level: 0.58, tremble: random.number(17, 21) });
	}

	#hoot(voice: Voice, pitch: number): void {
		for (const { start, length } of [{ start: 0, length: 0.2 }, { start: 0.32, length: 0.14 }, { start: 0.5, length: 0.46 }]) {
			voice.strike({ pitch: 372 * pitch, glide: 322 * pitch, start, attack: 0.05, hold: length * 0.65, length, level: 0.17 });
			voice.strike({ pitch: 744 * pitch, glide: 644 * pitch, start, attack: 0.05, hold: length * 0.4, length: length * 0.7, level: 0.035 });
			voice.breathe({ pitch: 640 * pitch, focus: 2, start, attack: 0.05, hold: length * 0.6, length, level: 0.07 });
		}
	}

	#jingle(voice: Voice, pitch: number): void {
		for (let index = 0; index < 6; index++) {
			const start = index * 0.085 + random.number(0, 0.02);
			for (const partial of [1, 1.41, 2.09]) voice.strike({ pitch: random.number(2450, 2700) * pitch * partial, start, attack: 0.001, length: random.number(0.09, 0.2), level: 0.075 });
		}
	}

	#sparkle(voice: Voice, pitch: number): void {
		const scale = Sound.#scale;
		const first = random.integer(0, 4);
		for (let index = 0; index < 4; index++) this.#pluck(voice, 1047 * pitch * scale[first + index], index * random.number(0.05, 0.07));
	}

	#pluck(voice: Voice, pitch: number, start: number): void {
		voice.strike({ pitch, start, attack: 0.002, length: 0.42, level: 0.12, shape: "triangle" });
		voice.strike({ pitch: pitch * 3.01, start, attack: 0.001, length: 0.12, level: 0.025 });
	}

	#pop(voice: Voice, pitch: number): void {
		voice.strike({ pitch: 280 * pitch, glide: 980 * pitch, attack: 0.004, length: 0.085, level: 0.3 });
	}

	#merge(voice: Voice, pitch: number): void {
		voice.strike({ pitch: 210 * pitch, glide: 460 * pitch, attack: 0.01, length: 0.12, level: 0.26 });
		for (const [index, step] of [1, 5 / 4, 3 / 2].entries()) voice.strike({ pitch: 523 * pitch * step, start: 0.07 + index * 0.045, attack: 0.003, length: 0.34, level: 0.12, shape: "triangle" });
	}

	#bell(voice: Voice, pitch: number): void {
		for (const { partial, level, length } of [{ partial: 0.5, level: 0.08, length: 3.4 }, { partial: 1, level: 0.1, length: 2.8 }, { partial: 1.003, level: 0.06, length: 2.8 }, { partial: 1.19, level: 0.08, length: 2 }, { partial: 1.5, level: 0.05, length: 1.6 }, { partial: 2, level: 0.07, length: 1.3 }, { partial: 2.74, level: 0.03, length: 0.7 }, { partial: 4.1, level: 0.02, length: 0.35 }]) voice.strike({ pitch: 440 * pitch * partial, attack: 0.003, length, level });
	}

	#yawn(voice: Voice, pitch: number): void {
		voice.sing({ pitches: [210 * pitch, 330 * pitch, 300 * pitch, 150 * pitch], vowels: [{ low: 420, high: 900 }, { low: 780, high: 1250 }, { low: 700, high: 1100 }, { low: 340, high: 760 }], length: 1.25, level: 0.34, breath: 0.4 });
	}

	#meow(voice: Voice, pitch: number): void {
		const top = random.number(640, 740) * pitch;
		voice.sing({ pitches: [top * 0.72, top, top * 0.92, top * 0.58], vowels: [{ low: 420, high: 2300 }, { low: 950, high: 1750 }, { low: 900, high: 1400 }, { low: 460, high: 880 }], length: random.number(0.46, 0.62), level: 0.34, breath: 0.12 });
	}

	#hiss(voice: Voice, pitch: number): void {
		voice.breathe({ pitch: 4200 * pitch, middle: 5600 * pitch, glide: 3600 * pitch, focus: 0.9, attack: 0.05, hold: 0.36, length: 0.66, level: 0.2 });
		voice.breathe({ pitch: 1900 * pitch, focus: 2, attack: 0.03, length: 0.4, level: 0.07 });
	}

	#purr(voice: Voice, pitch: number): void {
		const rate = random.number(23, 26);
		voice.breathe({ filter: "lowpass", pitch: 330 * pitch, middle: 460 * pitch, glide: 330 * pitch, focus: 2, attack: 0.18, hold: 0.6, length: 0.8, level: 0.5, tremble: rate });
		voice.breathe({ filter: "lowpass", pitch: 280 * pitch, middle: 360 * pitch, glide: 260 * pitch, focus: 2, start: 0.74, attack: 0.2, hold: 0.6, length: 0.95, level: 0.42, tremble: rate * 0.9 });
	}

	#giggle(voice: Voice, pitch: number): void {
		const count = random.integer(4, 6);
		for (let index = 0; index < count; index++) {
			const top = (560 - index * 26) * pitch * random.number(0.97, 1.03);
			voice.sing({ pitches: [top * 1.08, top, top * 0.86], vowels: [{ low: 420, high: 2300 }, { low: 520, high: 2100 }], start: index * 0.115, length: 0.095, level: 0.34 - index * 0.025, breath: 0.35 });
		}
	}

	#shiver(voice: Voice, pitch: number): void {
		for (let index = 0; index < 14; index++) voice.sing({ pitches: [250 * pitch, 230 * pitch], vowels: [{ low: 380, high: 1300 }], start: index * 0.044, length: 0.04, level: 0.62 - index * 0.03, breath: 0 });
		for (let index = 0; index < 6; index++) voice.strike({ pitch: 2100, glide: 1700, start: 0.66 + index * 0.06, attack: 0.001, length: 0.018, level: 0.12 });
	}

	#cloth(voice: Voice, pitch: number): void {
		voice.breathe({ pitch: 1300 * pitch, middle: 2500 * pitch, glide: 1500 * pitch, focus: 0.8, attack: 0.05, hold: 0.09, length: 0.18, level: 0.2 });
		voice.breathe({ pitch: 1900 * pitch, glide: 1000 * pitch, focus: 0.8, start: random.number(0.1, 0.14), attack: 0.03, length: 0.15, level: 0.16 });
	}

	#wave(voice: Voice, pitch: number): void {
		voice.breathe({ filter: "lowpass", pitch: 240 * pitch, middle: 1150 * pitch, glide: 300 * pitch, attack: 1.1, hold: 1.7, length: 3.4, level: 0.36 });
		voice.breathe({ pitch: 2600 * pitch, glide: 3400 * pitch, focus: 0.7, start: 1, attack: 0.5, hold: 0.9, length: 2.3, level: 0.07 });
	}

	#trophy(voice: Voice, pitch: number): void {
		const melody = [659, 784, 1047, 1319, 1568];
		const count = min(melody.length, 2 + pitch);
		for (let index = 0; index < count; index++) this.#chime(voice, melody[index], index * 0.095);
		if (pitch < 2) return;
		const end = (count - 1) * 0.095;
		for (const step of [523, 659, 784]) voice.strike({ pitch: step, start: end, attack: 0.02, length: 0.5 + pitch * 0.25, level: 0.05, shape: "triangle" });
		if (pitch < 3) return;
		voice.strike({ pitch: 262, start: end, attack: 0.02, length: 1.3, level: 0.13 });
		for (let index = 0; index < 5; index++) voice.strike({ pitch: random.number(3000, 4300), start: end + 0.12 + index * 0.075, attack: 0.001, length: 0.16, level: 0.03 });
		if (pitch < 4) return;
		for (const [index, step] of [1047, 1319, 1568, 2093].entries()) this.#chime(voice, step, end + 0.42 + index * 0.075);
		for (const step of [349, 523, 698]) voice.strike({ pitch: step, start: end + 0.42, attack: 0.03, length: 0.5, level: 0.06, shape: "triangle" });
		for (const step of [262, 392, 523, 784]) voice.strike({ pitch: step, start: end + 0.8, attack: 0.03, length: 2, level: 0.07, shape: "triangle" });
	}

	#chime(voice: Voice, pitch: number, start: number): void {
		voice.strike({ pitch, start, attack: 0.002, length: 0.7, level: 0.13 });
		voice.strike({ pitch: pitch * 2.76, start, attack: 0.001, length: 0.2, level: 0.03 });
		voice.strike({ pitch: pitch * 2, start, attack: 0.002, length: 0.4, level: 0.035, shape: "triangle" });
	}

	#finale(voice: Voice): void {
		const scale = Sound.#scale;
		for (let index = 0; index < 5; index++) this.#pluck(voice, 523 * scale[4 - index], index * 0.15);
		for (let index = 0; index < 16; index++) this.#pluck(voice, 523 * scale[index % 8], 0.9 + index * 0.125);
		for (const [index, root] of [349, 392, 440, 392, 349].entries()) {
			const start = 2.9 + index * 0.3;
			for (const step of [1, 5 / 4, 3 / 2]) voice.strike({ pitch: root * step, start, attack: 0.008, length: 0.34, level: 0.07, shape: "triangle" });
			voice.strike({ pitch: 2600, start: start + 0.15, attack: 0.001, length: 0.09, level: 0.04 });
		}
		voice.breathe({ pitch: 500, glide: 4200, focus: 1, start: 4.35, attack: 0.5, length: 0.56, level: 0.09 });
		for (const step of [131, 262, 392, 523, 659, 784]) voice.strike({ pitch: step, start: 4.9, attack: 0.012, length: 1.6, level: 0.075, shape: "triangle" });
		for (const [index, step] of [1047, 1319, 1568, 2093].entries()) this.#chime(voice, step, 4.9 + index * 0.09);
		for (let index = 0; index < 8; index++) voice.strike({ pitch: random.number(3000, 4600), start: 5.2 + index * 0.09, attack: 0.001, length: 0.2, level: max(0.01, 0.034 - index * 0.003) });
	}
}
//#endregion
