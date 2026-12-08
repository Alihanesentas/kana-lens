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
