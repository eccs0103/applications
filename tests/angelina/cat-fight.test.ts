"use strict";

import "adaptive-extender/node";
import { Random } from "adaptive-extender/node";
import { describe, it, expect } from "vitest";
import { Act, Beat, CatFight, Field, Fur, Phase, Wall, type Incident, type Rival } from "../../angelina/models/cat-fight.js";

class Arena {
	static #step: number = 1 / 60;
	#fight: CatFight;
	#incidents: Incident[] = [];

	constructor(seed: number, round: number, field: Field) {
		this.#fight = new CatFight(new Random(seed), field, round);
	}

	get fight(): CatFight {
		return this.#fight;
	}

	get incidents(): readonly Incident[] {
		return this.#incidents;
	}

	get beats(): Beat[] {
		return this.#incidents.map(({ beat }) => beat);
	}

	run(seconds: number): void {
		const step = Arena.#step;
		for (let time = 0; time < seconds; time += step) this.#incidents.push(...this.#fight.update(step));
	}

	reach(phase: Phase, limit: number): void {
		const step = Arena.#step;
		const fight = this.#fight;
		for (let time = 0; time < limit; time += step) {
			if (fight.phase === phase) return;
			this.#incidents.push(...fight.update(step));
		}
		throw new RangeError(`The fight did not reach '${phase}' in ${limit} s`);
	}

	start(): void {
		this.reach(Phase.fight, 4);
	}

	hit(rival: Rival): void {
		const fight = this.#fight;
		for (let time = 0; time < 12; time += 0.05) {
			if (rival.rise > 0.9 && rival.home) break;
			this.run(0.05);
		}
		const { head } = rival;
		fight.toss(head, head);
		this.run(0.36);
	}

	provoke(): void {
		const fight = this.#fight;
		const { girl } = fight.field;
		const spot = girl.outside({ x: 200, y: 0 });
		fight.toss(spot, spot);
	}

	bury(): void {
		const fight = this.#fight;
		for (let time = 0; time < 300 && fight.phase === Phase.fight; time++) {
			this.provoke();
			this.run(1);
		}
	}
}

describe("Wall", () => {
	it("loses snow where it is hit, never all of it, and grows back slowly", () => {
		const wall = new Wall(46, 46);
		expect(wall.crest(0)).toBe(46);
		wall.hit(0, 0.4);
		expect(wall.crest(0)).toBeCloseTo(46 * 0.6);
		expect(wall.crest(46)).toBe(46);
		for (let count = 0; count < 10; count++) wall.hit(0, 0.4);
		expect(wall.crest(0)).toBeGreaterThan(0);
		wall.update(1);
		expect(wall.crest(0)).toBeLessThan(46 * 0.2);
		wall.update(60);
		expect(wall.crest(0)).toBe(46);
	});

	it("stops only what flies into it", () => {
		const wall = new Wall(46, 46);
		expect(wall.stops({ x: 0, y: -20 })).toBe(true);
		expect(wall.stops({ x: 0, y: -60 })).toBe(false);
		expect(wall.stops({ x: 80, y: -20 })).toBe(false);
	});
});

describe("CatFight", () => {
	it("shows the cats one after another, then starts by itself", () => {
		const arena = new Arena(1, 1, Field.tall);
		const { fight } = arena;
		arena.run(0.6);
		expect(fight.rivals.map(({ act }) => act)).toEqual([Act.reveal, Act.hidden, Act.hidden]);
		arena.start();
		expect(fight.time).toBeLessThan(0.1);
	});

	it("starts at once when she throws first", () => {
		const { fight } = new Arena(1, 1, Field.tall);
		fight.toss({ x: 100, y: 500 }, { x: 200, y: 560 });
		expect(fight.phase).toBe(Phase.fight);
		expect(fight.balls).toHaveLength(1);
	});

	it("gives every cat its own wind-up and ball", () => {
		const { fight } = new Arena(1, 1, Field.tall);
		const [ginger, grey, black] = fight.rivals.map(rival => rival.throw(new Random(1), { x: 0, y: 0 }, 0));
		expect(grey.radius).toBeGreaterThan(ginger.radius);
		expect(ginger.radius).toBeGreaterThan(black.radius);
		for (const ball of [ginger, grey, black]) ball.update(0.7);
		expect(black.landed).toBe(true);
		expect(ginger.part).toBeGreaterThan(grey.part);
	});

	it("puts a snow hat on a cat hit in the head, and knocks back one hit in the body", () => {
		for (const [height, act, beat] of [[0, Act.capped, Beat.head], [40, Act.knocked, Beat.body]] as const) {
			const arena = new Arena(2, 1, Field.tall);
			arena.start();
			const rival = arena.fight.rival(Fur.ginger);
			rival.wall.flatten();
			rival.do(Act.laugh, 20);
			arena.run(1);
			const { x, y } = rival.head;
			arena.fight.toss({ x, y }, { x, y: y + height });
			arena.run(0.4);
			expect(rival.act).toBe(act);
			expect(rival.hits).toBe(1);
			expect(arena.beats).toContain(beat);
		}
	});

	it("makes a cat dizzy after three quick hits, and it gives up after five", () => {
		const arena = new Arena(3, 1, Field.tall);
		arena.start();
		const rival = arena.fight.rival(Fur.grey);
		for (let count = 0; count < 3; count++) arena.hit(rival);
		expect(rival.act).toBe(Act.dizzy);
		expect(arena.beats).toContain(Beat.dizzy);
		for (let count = 0; count < 2; count++) arena.hit(rival);
		expect(rival.beaten).toBe(true);
		expect(rival.act).toBe(Act.surrender);
		arena.run(2.5);
		expect(rival.act).toBe(Act.asleep);
		expect(rival.spot).toBe(rival.camp.bed);
	});

	it("does not count hits on a cat that gave up", () => {
		const arena = new Arena(4, 1, Field.tall);
		arena.start();
		const rival = arena.fight.rival(Fur.ginger);
		for (let count = 0; count < 5; count++) rival.bury();
		arena.run(2.5);
		const { bed } = rival.camp;
		arena.fight.toss(bed, bed.outside({ x: 0, y: -20 }));
		arena.run(0.4);
		expect(rival.hits).toBe(5);
		expect(rival.act).toBe(Act.mercy);
		expect(arena.beats).toContain(Beat.mercy);
	});

	it("breaks the wall of a hidden cat and makes it flinch", () => {
		const arena = new Arena(5, 1, Field.tall);
		arena.start();
		const rival = arena.fight.rival(Fur.ginger);
		const point = rival.camp.post.outside({ x: 0, y: -20 });
		rival.do(Act.hidden, 20);
		arena.fight.toss(point, point);
		arena.run(0.36);
		expect(rival.hits).toBe(0);
		expect(rival.wall.crest(0)).toBeLessThan(30);
		expect(rival.act).toBe(Act.flinch);
	});

	it("laughs at a wide miss and flinches at a near one", () => {
		for (const [distance, act] of [[60, Act.laugh], [38, Act.flinch]] as const) {
			const arena = new Arena(6, 1, Field.tall);
			arena.start();
			const rival = arena.fight.rival(Fur.ginger);
			rival.do(Act.hope, 20);
			arena.run(1);
			const { head } = rival;
			arena.fight.toss(head, head.outside({ x: 0, y: -distance }));
			arena.run(0.4);
			expect(rival.act).toBe(act);
			expect(rival.hits).toBe(0);
		}
	});

	it("drops the snow of a fir on the cat below, once", () => {
		const arena = new Arena(7, 1, Field.tall);
		arena.start();
		const rival = arena.fight.rival(Fur.grey);
		const fir = ReferenceError.suppress(rival.fir, "The grey cat has no fir");
		const top = fir.spot.outside({ x: 0, y: -96 });
		arena.fight.toss(top, top);
		arena.run(1);
		expect(rival.act).toBe(Act.buried);
		expect(rival.hits).toBe(1);
		arena.fight.toss(top, top);
		arena.run(1);
		expect(rival.hits).toBe(1);
		expect(arena.beats.filter(beat => beat === Beat.fir)).toHaveLength(1);
		expect(arena.beats).toContain(Beat.bare);
	});

	it("scares the moon, lights a star in the sky and leaves a mark on the snow", () => {
		const arena = new Arena(8, 1, Field.tall);
		const { fight } = arena;
		const { moon } = fight.field;
		fight.toss(moon, moon);
		arena.run(0.3);
		expect(fight.dazzled).toBe(true);
		arena.run(2);
		expect(fight.dazzled).toBe(false);
		fight.toss({ x: 200, y: 60 }, { x: 200, y: 60 });
		arena.run(0.4);
		fight.toss({ x: 200, y: 540 }, { x: 200, y: 540 });
		arena.run(0.4);
		expect(arena.beats).toEqual(expect.arrayContaining([Beat.moon, Beat.sky, Beat.snow]));
	});

	it("bursts two balls that meet in the air", () => {
		const arena = new Arena(9, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		for (let time = 0; time < 20 && fight.balls.length === 0; time += 0.05) arena.run(0.05);
		const [ball] = fight.balls;
		fight.toss(ball.spot, ball.spot);
		arena.run(0.1);
		expect(arena.beats).toContain(Beat.burst);
		expect(fight.balls).toHaveLength(0);
	});

	it("keeps her dry behind the wall, and the wall pays for it", () => {
		const arena = new Arena(10, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		fight.ducked = true;
		let lowest = 76;
		for (let count = 0; count < 40; count++) {
			arena.provoke();
			arena.run(0.5);
			lowest = Math.min(lowest, fight.wall.crest(0));
		}
		const { beats } = arena;
		expect(beats).toContain(Beat.shield);
		expect(beats.filter(beat => beat === Beat.hurt).length).toBeLessThan(3);
		expect(fight.phase).toBe(Phase.fight);
		expect(lowest).toBeLessThan(76);
	});

	it("covers her after four hits, then her giant ball flattens every cat and the cats aim worse", () => {
		const arena = new Arena(11, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		arena.bury();
		expect(fight.phase).toBe(Phase.covered);
		expect(fight.ease).toBe(1);
		expect(fight.rivals.filter(({ beaten }) => !beaten).every(({ act }) => act === Act.cheer)).toBe(true);
		arena.reach(Phase.giant, 4);
		fight.toss({ x: 0, y: 0 }, { x: 0, y: 0 });
		expect(fight.phase).toBe(Phase.roll);
		arena.reach(Phase.fight, 8);
		expect(arena.incidents.filter(({ beat }) => beat === Beat.flat).map(({ fur }) => fur)).toEqual([Fur.ginger, Fur.grey, Fur.black]);
		expect(fight.snow).toBe(0);
		expect(fight.giant).toBeNull();
	});

	it("throws the giant ball by itself when she waits", () => {
		const arena = new Arena(12, 1, Field.tall);
		arena.start();
		arena.bury();
		arena.reach(Phase.roll, 9);
	});

	it("ends in victory with bows and one fish", () => {
		const arena = new Arena(13, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		for (const rival of fight.rivals) {
			for (let count = 0; count < 5; count++) rival.flatten();
		}
		arena.reach(Phase.victory, 8);
		expect(fight.settled).toBe(false);
		arena.run(8);
		expect(fight.settled).toBe(true);
		expect(arena.beats.filter(beat => beat === Beat.gift)).toHaveLength(1);
		for (const { spot, camp } of fight.rivals) expect(spot).toBe(camp.line);
	});

	it("makes peace step by step when she throws nothing", () => {
		const arena = new Arena(14, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		arena.run(4.2);
		expect(fight.rivals.map(({ act }) => act)).toEqual([Act.puzzled, Act.puzzled, Act.puzzled]);
		arena.run(1.6);
		expect(fight.rival(Fur.ginger).act).toBe(Act.peer);
		arena.run(2.8);
		expect(fight.rival(Fur.black).act).toBe(Act.sniff);
		arena.reach(Phase.truce, 2);
		arena.run(6.5);
		expect(fight.settled).toBe(true);
		for (const { act, spot, camp } of fight.rivals) {
			expect(act).toBe(Act.purr);
			expect(spot).toBe(camp.nest);
		}
	});

	it("scares the curious cat home with one throw", () => {
		const arena = new Arena(15, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		arena.run(8.6);
		arena.provoke();
		arena.run(1);
		expect(fight.doubt).toBe(0);
		expect(fight.rival(Fur.black).home).toBe(true);
		expect(arena.beats).toContain(Beat.alarm);
		arena.run(3);
		expect(fight.phase).toBe(Phase.fight);
	});

	it("hints at peace only from the second fight on", () => {
		for (const round of [1, 2]) {
			const arena = new Arena(16, round, Field.tall);
			let hopes = 0;
			arena.start();
			for (let count = 0; count < 400; count++) {
				arena.provoke();
				arena.run(0.5);
				if (arena.fight.rivals.some(({ act }) => act === Act.hope)) hopes++;
			}
			if (round === 1) expect(hopes).toBe(0);
			else expect(hopes).toBeGreaterThan(0);
		}
	});

	it("moves the cats to their new places when the screen turns", () => {
		const arena = new Arena(17, 1, Field.tall);
		const { fight } = arena;
		arena.start();
		fight.arrange(Field.wide);
		expect(fight.field).toBe(Field.wide);
		for (const { spot, camp, fur } of fight.rivals) {
			expect(camp).toBe(Field.wide.camp(fur));
			expect(spot).toBe(camp.post);
		}
	});

	it("plays the same fight for the same seed", () => {
		const [first, second] = [18, 18].map((seed) => {
			const arena = new Arena(seed, 2, Field.wide);
			for (let count = 0; count < 60; count++) {
				arena.run(0.5);
				arena.provoke();
			}
			return arena.incidents.map(({ beat, spot, fur }) => `${beat} ${spot.x} ${spot.y} ${fur}`);
		});
		expect(first.length).toBeGreaterThan(20);
		expect(second).toEqual(first);
	});

	it("can never be lost, however badly she plays", () => {
		for (const field of [Field.tall, Field.wide]) {
			for (let seed = 20; seed < 26; seed++) {
				const arena = new Arena(seed, 1, field);
				const { fight } = arena;
				for (let count = 0; count < 600; count++) {
					arena.provoke();
					arena.run(0.5);
					expect(fight.snow).toBeLessThanOrEqual(4);
				}
				expect(arena.beats).toContain(Beat.covered);
				expect(arena.beats).toContain(Beat.flat);
				expect(fight.ease).toBeLessThanOrEqual(3);
			}
		}
	});
});
