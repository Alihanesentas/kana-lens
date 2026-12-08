import { describe, expect, test } from "vitest";
import { createKanjiLookup, toKanji, type KanjidicCharacter } from "../src/kanji";

const reading = (type: string, value: string) => ({ type, value });
const meaning = (value: string, lang = "en") => ({ lang, value });

const east: KanjidicCharacter = {
  literal: "東",
  misc: { strokeCounts: [8] },
  readingMeaning: {
    groups: [
      {
        readings: [reading("pinyin", "dong1"), reading("ja_on", "トウ"), reading("ja_kun", "ひがし")],
        meanings: [meaning("east"), meaning("est", "fr")],
      },
    ],
  },
};

describe("converting KANJIDIC characters", () => {
  test("keeps English meanings, Japanese readings and the stroke count", () => {
    expect(toKanji([east])).toEqual([{ char: "東", meanings: ["east"], on: ["トウ"], kun: ["ひがし"], strokes: 8 }]);
  });

  test("keeps at most three of each", () => {
    const many = {
      ...east,
      readingMeaning: {
        groups: [
          {
            readings: ["ア", "イ", "ウ", "エ"].map((r) => reading("ja_on", r)),
            meanings: ["a", "b", "c", "d"].map((m) => meaning(m)),
          },
        ],
      },
    };
    const [kanji] = toKanji([many]);
    expect(kanji!.on).toEqual(["ア", "イ", "ウ"]);
    expect(kanji!.meanings).toEqual(["a", "b", "c"]);
  });

  test("skips characters without an English meaning", () => {
    expect(toKanji([{ ...east, readingMeaning: null }])).toEqual([]);
    expect(toKanji([{ ...east, readingMeaning: { groups: [{ readings: [], meanings: [meaning("est", "fr")] }] } }])).toEqual([]);
  });
});

describe("looking up a kanji", () => {
  test("finds it by its character", () => {
    const lookup = createKanjiLookup(toKanji([east]));
    expect(lookup("東")?.meanings).toEqual(["east"]);
    expect(lookup("西")).toBeUndefined();
  });
});
