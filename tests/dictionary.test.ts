import { describe, expect, test } from "vitest";
import { createDictionary, type Entry } from "../src/dictionary";

const entry = (kanji: string[], kana: string[], ...meanings: string[]): Entry => ({
  kanji,
  kana,
  meanings,
});

const cloud = entry(["雲"], ["くも"], "cloud");
const spider = entry(["蜘蛛"], ["くも"], "spider");
const stageLeft = entry(["上手"], ["かみて"], "right side of the stage");
const skilful = entry(["上手"], ["じょうず"], "skilful");
const go = entry(["行く"], ["いく"], "to go");
const coffee = entry([], ["コーヒー"], "coffee");

const lookup = createDictionary([cloud, spider, stageLeft, skilful, go, coffee]);
const word = (surface: string, reading: string, base = surface) => ({
  surface,
  base,
  reading,
  romaji: "",
  pos: "名詞",
});

describe("looking up a word", () => {
  test("returns nothing for a word that is not in the dictionary", () => {
    expect(lookup(word("猫", "ネコ"))).toEqual([]);
  });

  test("finds a word by its kanji spelling", () => {
    expect(lookup(word("雲", "クモ"))).toEqual([cloud]);
  });

  test("returns every meaning of a kana spelling", () => {
    expect(lookup(word("くも", "クモ"))).toEqual([cloud, spider]);
  });

  test("puts the entry matching the reading first", () => {
    expect(lookup(word("上手", "ジョウズ"))).toEqual([skilful, stageLeft]);
  });

  test("uses the dictionary form of a conjugated verb", () => {
    expect(lookup(word("行った", "イッタ", "行く"))).toEqual([go]);
  });

  test("finds a katakana word", () => {
    expect(lookup(word("コーヒー", "コーヒー"))).toEqual([coffee]);
  });

  test("falls back to the written form when the dictionary form is missing", () => {
    expect(lookup(word("雲", "クモ", "unknown"))).toEqual([cloud]);
  });
});

describe("looking up particles and auxiliaries", () => {
  const feather = entry(["羽"], ["は"], "feather");
  const topic = { ...entry([], ["は"], "topic marker", "tooth"), particle: ["topic marker"] };
  const polite = { ...entry([], ["ます"], "politeness"), auxiliary: ["politeness"] };
  const measure = entry(["升"], ["ます"], "measure");
  const find = createDictionary([feather, topic, polite, measure]);

  test("gives a particle only its particle meanings", () => {
    const found = find({ ...word("は", "ハ"), pos: "助詞" });
    expect(found.map((e) => e.meanings)).toEqual([["topic marker"]]);
  });

  test("gives an auxiliary only its auxiliary meanings", () => {
    const found = find({ ...word("まし", "マシ", "ます"), pos: "助動詞" });
    expect(found.map((e) => e.meanings)).toEqual([["politeness"]]);
  });

  test("returns nothing rather than an unrelated noun", () => {
    expect(find({ ...word("羽", "ハ"), pos: "助詞" })).toEqual([]);
  });
});
