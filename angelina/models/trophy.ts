"use strict";

import "adaptive-extender/core";
import { Find } from "./progress.js";

//#region Trophy
export enum Grade {
	bronze = "bronze",
	silver = "silver",
	gold = "gold",
	platinum = "platinum",
}

export class Trophy {
	static #all: ReadonlyMap<Grade, ReadonlyMap<Find, Trophy>> = new Map([
		[Grade.bronze, new Map<Find, Trophy>([
			[Find.first, new Trophy("It has begun", "The yard was so peaceful a second ago.", "Throw a snowball.")],
			[Find.twirl, new Trophy("Outfit check", "Turn around. Yes. Perfect.", "Tap the girl.")],
			[Find.window, new Trophy("Somebody is home", "Sorry! Wrong window!", "The house looks asleep.")],
			[Find.roof, new Trophy("Free roof cleaning", "No tip, though.", "That roof carries too much snow.")],
			[Find.lamp, new Trophy("Lights out", "Who turned off the... oh. You.", "There is only one lantern here.")],
			[Find.bird, new Trophy("Not in the mood", "It will tell everyone about this.", "Someone small is watching from above.")],
			[Find.tree, new Trophy("Tree shower", "It feels ten kilos lighter.", "The fir is hiding under the snow.")],
			[Find.hat, new Trophy("Hats off", "He bows to you. Sort of.", "The snowman is very proud of his hat.")],
			[Find.cat, new Trophy("He throws back", "Fair enough.", "Even a cat has limits.")],
			[Find.box, new Trophy("Special delivery", "Signed for by: you.", "One pile of snow has a ribbon.")],
			[Find.merge, new Trophy("One plus one", "Two small things made a better one.", "Same meets same in the toy box.")],
		])],
		[Grade.silver, new Map<Find, Trophy>([
			[Find.door, new Trophy("Knock, knock", "The landlord has whiskers.", "Knock politely. With snow.")],
			[Find.chimney, new Trophy("Smoke rings", "Santa is taking another entrance.", "What if the smoke had nowhere to go?")],
			[Find.lights, new Trophy("Now it is New Year", "The sweater was not optional.", "The fir is missing something.")],
			[Find.snowman, new Trophy("Lost his head", "It happens around you.", "Keep going. He can take it. Probably.")],
			[Find.rabbit, new Trophy("Two ears on the hill", "It was just leaving. It says keep the coat.", "The hill has ears.")],
			[Find.bell, new Trophy("A quiet bell", "And everything is calm for a moment.", "There is a small chapel far on the hill.")],
			[Find.moon, new Trophy("Too bright up here", "The moon has style now. You too.", "Wake him gently.")],
			[Find.star, new Trophy("Make a wish", "Do not tell anybody.", "The sky has room for more stars.")],
			[Find.dark, new Trophy("Only the stars", "Shh. Look up.", "Two lights keep the night away.")],
			[Find.duel, new Trophy("Snowball champion", "The cats demand a rematch.", "Win the snowball fight.")],
		])],
		[Grade.gold, new Map<Find, Trophy>([
			[Find.owl, new Trophy("Night shift", "Dressed for the night. The owl approves.", "Two eyes open only in the dark.")],
			[Find.mini, new Trophy("Made by hand", "He has your smile.", "Snow on snow on snow, in one place.")],
			[Find.shell, new Trophy("Aren't you cold?", "A summer dress. In December. Bold.", "Something from the sea lies deep under the snow.")],
			[Find.constellation, new Trophy("The great cat", "It was up there the whole time.", "Some stars wait for a truly dark night.")],
			[Find.spotlight, new Trophy("The star of the evening", "Everybody is looking. As they should.", "One light, one star, right outfit.")],
			[Find.truce, new Trophy("Best friends", "He forgives you. The hoodie has ears.", "Not every fight is won by throwing.")],
			[Find.giant, new Trophy("The biggest star", "It did not fit in the box. The gown did.", "How big can a toy get?")],
			[Find.wardrobe, new Trophy("Nothing to wear", "Eleven outfits. Still nothing to wear.", "Find every outfit.")],
		])],
		[Grade.platinum, new Map<Find, Trophy>([
			[Find.ending, new Trophy("The whole garland", "Every light is on. All because of you.", "Light every other bulb.")],
		])],
	]);
	#title: string;
	#comment: string;
	#hint: string;

	constructor(title: string, comment: string, hint: string) {
		this.#title = title;
		this.#comment = comment;
		this.#hint = hint;
	}

	static of(find: Find): Trophy {
		const trophy = Trophy.#all.get(Trophy.grade(find))?.get(find);
		if (trophy === undefined) throw new ReferenceError(`No trophy for '${find}'`);
		return trophy;
	}

	static grade(find: Find): Grade {
		for (const [grade, trophies] of Trophy.#all) {
			if (trophies.has(find)) return grade;
		}
		throw new ReferenceError(`No grade for '${find}'`);
	}

	get title(): string {
		return this.#title;
	}

	get comment(): string {
		return this.#comment;
	}

	get hint(): string {
		return this.#hint;
	}
}
//#endregion
