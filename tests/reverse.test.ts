import { describe, expect, test } from "vitest";
import type { Entry } from "../src/dictionary";
import { createReverseDictionary } from "../src/reverse";

const entry = (kanji: string, kana: string, ...meanings: string[]): Entry => ({ kanji: kanji ? [kanji] : [], kana: [kana], meanings });

const entries = [
  entry("目録", "もくろく", "catalogue; catalog; list"),
  entry("子猫", "こねこ", "kitten; cat"),
  entry("猫", "ねこ", "cat (esp. the domestic cat, Felis catus)", "shamisen"),
  entry("食べる", "たべる", "to eat", "to live on (e.g. a salary)"),
  entry("象", "ぞう", "elephant"),
  entry("駅", "えき", "station; railway station; train station"),
  entry("", "ケーキ", "cake"),
];
const find = createReverseDictionary(entries);
const words = (query: string) => find(query).map((e) => e.kanji[0] ?? e.kana[0]);

describe("finding Japanese words from English", () => {
  test("puts the word whose first meaning is the query first", () => {
    expect(words("cat")).toEqual(["猫", "子猫"]);
  });

  test("ignores case, spaces and the to of a verb", () => {
    expect(words("  Eat ")).toEqual(["食べる"]);
    expect(words("to eat")).toEqual(["食べる"]);
  });

  test("finds a word from a phrase in its meanings", () => {
    expect(words("train station")).toEqual(["駅"]);
  });

  test("finds a word spelled slightly wrong", () => {
    expect(words("elephnt")).toEqual(["象"]);
    expect(words("staton")).toEqual(["駅"]);
    expect(words("cake")).toEqual(["ケーキ"]);
  });

  test("does not take short words for each other", () => {
    expect(words("cot")).toEqual([]);
  });

  test("finds words that start with what is typed", () => {
    expect(words("catalo")).toEqual(["目録"]);
  });

  test("gives at most the asked number", () => {
    expect(createReverseDictionary(entries, { limit: 1 })("cat")).toHaveLength(1);
  });

  test("gives nothing for nothing", () => {
    expect(words(" ")).toEqual([]);
  });
});
