import { beforeAll, describe, expect, test } from "vitest";
import { createDictionary, type Entry } from "../src/dictionary";
import { countedInKana } from "../src/how-many";
import { loadWordSplitter, type Splitter } from "../src/words";

const entries: Entry[] = [
  { kanji: ["虹"], kana: ["にじ"], meanings: ["rainbow"] },
  { kanji: ["日本"], kana: ["にほん"], meanings: ["Japan"] },
  { kanji: ["鉛筆"], kana: ["えんぴつ"], meanings: ["pencil"] },
];
const lookup = createDictionary(entries);
let split: Splitter;
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
  split.learn(entries);
});
const word = (text: string, surface: string) => split(text).find((w) => w.surface === surface);

describe("何 with a counter", () => {
  test.each([
    ["鉛筆が何本ありますか", "何本", "ナンボン", "how many (long things)"],
    ["今何分ですか", "何分", "ナンプン", "how many minutes"],
    ["何曜日ですか", "何曜日", "ナンヨウビ", "what day of the week"],
    ["何時間かかりますか", "何時間", "ナンジカン", "how many hours"],
    ["猫が何匹いますか", "何匹", "ナンビキ", "how many (small animals)"],
  ])("%s: %s is one word, read %s", (text, surface, reading, meaning) => {
    expect(word(text, surface)).toMatchObject({ base: surface, pos: "名詞", reading, meaning });
  });

  test("何度も is many times", () => {
    expect(word("何度も言った", "何度")?.meaning).toBe("many times");
  });

  test("何 alone stays what it is", () => {
    expect(split("何か食べる").map((w) => w.surface)).toEqual(["何", "か", "食べる"]);
  });
});

describe("counted words written in kana", () => {
  test.each([
    ["いまなんじですか", "なんじ", "what time"],
    ["なんにんいますか", "なんにん", "how many people"],
    ["えんぴつをさんぼんください", "さんぼん", "3 long, thin things"],
    ["こどもがさんにんいます", "さんにん", "3 people"],
    ["じゅっぷんまってください", "じゅっぷん", "10 minutes"],
    ["しちじはんにいきます", "しちじはん", "7:30"],
    ["くがつにいく", "くがつ", "September"],
  ])("%s: %s is %s", (text, surface, meaning) => {
    expect(word(text, surface)?.meaning).toBe(meaning);
  });

  test("にじ is a time where a time stands, and else a rainbow", () => {
    const meaning = (text: string) => lookup(word(text, "にじ")!)[0]!.meanings[0];
    expect(meaning("にじにきてください")).toBe("2:00");
    expect(meaning("にじがでました")).toBe("rainbow");
  });

  test("にほん stays Japan", () => {
    expect(word("にほんへいく", "にほん")?.meaning).toBeUndefined();
  });

  test("さんかい may be a floor as well", () => {
    expect(countedInKana().get("よんかい")?.meaning).toMatch(/^4 times; 4th floor$/);
  });

  test("one gets up at seven", () => {
    expect(word("しちじにおきます", "おき")?.base).toBe("おきる");
    expect(word("つくえにおきます", "おき")?.base).toBe("おく");
  });
});
