import { describe, expect, test } from "vitest";
import { toEntries } from "../src/jmdict";

describe("converting JMdict words", () => {
  test("keeps spellings and one line per sense", () => {
    const word = {
      id: "1",
      kanji: [{ text: "雲", common: true }],
      kana: [{ text: "くも", common: true }],
      sense: [{ gloss: [{ text: "cloud" }] }, { gloss: [{ text: "gloom" }, { text: "shadow" }] }],
    };
    expect(toEntries([word])).toEqual([
      { kanji: ["雲"], kana: ["くも"], meanings: ["cloud", "gloom; shadow"] },
    ]);
  });

  test("skips words without any meaning", () => {
    expect(toEntries([{ kanji: [], kana: [{ text: "あ" }], sense: [{ gloss: [] }] }])).toEqual([]);
  });
});

describe("telling how a word is written", () => {
  const spelled = (text: string, common = true) => ({ text, common });
  const sense = (text: string, ...misc: string[]) => ({ partOfSpeech: ["pn"], misc, gloss: [{ text }] });

  test("marks a word mostly written in kana, in at least half of its senses", () => {
    const where = { kanji: [spelled("何処", false)], kana: [spelled("どこ")], sense: [sense("where", "uk"), sense("how much", "uk"), sense("other")] };
    expect(toEntries([where])).toEqual([{ kanji: ["何処"], kana: ["どこ"], meanings: ["where", "how much", "other"], inKana: "always", pos: ["pn"] }]);
    const well = { kanji: [spelled("良く")], kana: [spelled("よく")], sense: [sense("well", "uk")] };
    expect(toEntries([well])[0]!.inKana).toBe("mostly");
    const thing = { kanji: [spelled("物")], kana: [spelled("もの")], sense: [sense("thing"), sense("one’s things"), sense("because", "uk")] };
    expect(toEntries([thing])[0]!.inKana).toBe("sometimes");
    const cat = { kanji: [spelled("猫")], kana: [spelled("ねこ")], sense: [sense("cat")] };
    expect(toEntries([cat])[0]).not.toHaveProperty("inKana");
  });

  test("names the readings hardly used, unless all of them are", () => {
    const nine = { kanji: [spelled("九")], kana: [spelled("きゅう"), spelled("この", false)], sense: [sense("nine")] };
    expect(toEntries([nine])[0]!.rare).toEqual(["この"]);
    const only = { kanji: [spelled("九")], kana: [spelled("きゅう", false)], sense: [sense("nine")] };
    expect(toEntries([only])[0]).not.toHaveProperty("rare");
  });
});

test("tells how common the kanji of a word are, by its rarest", () => {
  const word = (text: string) => ({ kanji: [{ text }], kana: [{ text: "x" }], sense: [{ gloss: [{ text: "x" }] }] });
  const rankOf = (char: string) => ({ 日: 1, 本: 11, 雨: 950 })[char];
  expect(toEntries([word("日本"), word("雨"), word("日飴")], rankOf).map((entry) => entry.common)).toEqual([3, 2, undefined]);
});

describe("converting grammar words", () => {
  test("marks the particle and auxiliary meanings", () => {
    const sense = (tag: string, text: string) => ({ partOfSpeech: [tag], gloss: [{ text }] });
    const word = {
      kanji: [],
      kana: [{ text: "x" }],
      sense: [sense("prt", "marker"), sense("aux-v", "polite"), sense("n", "thing")],
    };
    expect(toEntries([word])[0]).toMatchObject({ particle: ["marker"], auxiliary: ["polite"] });
  });
});
