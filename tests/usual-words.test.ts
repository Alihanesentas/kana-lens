import { beforeAll, describe, expect, test } from "vitest";
import { createDictionary, type Entry } from "../src/dictionary";
import { loadWordSplitter, type Splitter } from "../src/words";

const entry = (kanji: string, kana: string, ...meanings: string[]): Entry => ({ kanji: kanji ? [kanji] : [], kana: [kana], meanings });
const lookup = createDictionary([
  entry("三", "さん", "three; 3"),
  entry("", "さん", "Mr; Mrs; Miss; Ms; -san", "politeness marker"),
  entry("立ち", "たち", "departure"),
  entry("達", "たち", "pluralizing suffix (esp. for people and animals)"),
  entry("難", "なん", "difficulty; trouble"),
  entry("何", "なん", "what", "how many"),
  entry("尾", "お", "tail (of an animal)"),
  entry("御", "お", "honorific/polite/humble prefix"),
  entry("野", "の", "field; plain"),
  entry("為", "ため", "good; advantage", "sake; purpose"),
  entry("五日", "いつか", "5th day of the month"),
  entry("寺", "てら", "temple"),
  entry("眠る", "ねむる", "to sleep"),
  { ...entry("飲む", "のむ", "to drink", "to take (medicine)"), pos: ["v5m", "vt"] },
  entry("入る", "いる", "to enter"),
  entry("要る", "いる", "to be needed; to be necessary"),
]);

let split: Splitter;
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});
const word = (text: string, surface: string) => split(text).find((w) => w.surface === surface)!;
const meaning = (text: string, surface: string) => lookup(word(text, surface))[0]?.meanings[0];

describe("common words the splitter takes for others", () => {
  test("いい is good, unless something is said", () => {
    expect(word("とてもいいです", "いい")).toMatchObject({ base: "いい", pos: "形容詞" });
    expect(word("この店はとてもいい", "いい").pos).toBe("形容詞");
    expect(word("そういいました", "いい").pos).toBe("動詞");
    expect(word("いいたいことがある", "いい").base).toBe("いう");
  });

  test("よくない is not good", () => {
    expect(word("よくない", "よく").base).toBe("よい");
  });

  test("いってきます is said when going", () => {
    expect(word("いってきます", "いって").base).toBe("いく");
    expect(word("いってらっしゃい", "いって").base).toBe("いく");
    expect(word("そういっている", "いって").base).not.toBe("いく");
  });

  test("rain falls and does not get off", () => {
    expect(word("雨が降りそうです", "降り").base).toBe("降る");
    expect(word("電車を降ります", "降り").base).toBe("降りる");
  });

  test("people are there, money is needed", () => {
    expect(word("ここにいる", "いる").conjugation).toBe("一段");
    expect(word("そこに誰かいる", "いる").conjugation).toBe("一段");
    expect(meaning("お金がいる", "いる")).toMatch(/^to be needed/);
    expect(meaning("いらない", "いら")).toMatch(/^to be needed/);
  });

  test("あさって is a day, and the act of rummaging only after what is rummaged", () => {
    expect(word("あさって行く", "あさって")).toMatchObject({ base: "あさって", pos: "名詞", reading: "アサッテ" });
    expect(split("本をあさっている").some((w) => w.base === "あさる")).toBe(true);
  });

  test("じゃあ and なんでも are one word each", () => {
    expect(split("じゃあまた").map((w) => w.surface)).toEqual(["じゃあ", "また"]);
    expect(split("なんでもいい").map((w) => w.surface)).toEqual(["なんでも", "いい"]);
  });
});

describe("the meaning mostly meant comes first", () => {
  test.each([
    ["山田さんです", "さん", /^Mr/],
    ["子供たちが遊ぶ", "たち", /^pluralizing/],
    ["これはなんですか", "なん", /^what$/],
    ["お皿", "お", /^honorific/],
    ["日本のために働く", "ため", /^sake/],
    ["またいつか会おう", "いつか", /^someday/],
    ["泳ぐのは楽しい", "の", /^makes a noun/],
  ])("%s: %s", (text, surface, expected) => {
    expect(meaning(text, surface)).toMatch(expected);
  });

  test("and the others are kept after it", () => {
    expect(lookup(word("山田さんです", "さん")).map((e) => e.meanings[0])).toEqual(["Mr; Mrs; Miss; Ms; -san", "three; 3"]);
  });
});

describe("words the dictionary has only in another form", () => {
  test("a potential goes by its verb", () => {
    expect(meaning("お酒が飲める", "飲める")).toBe("can drink");
    expect(meaning("昨夜は眠れなかった", "眠れ")).toBe("can sleep");
  });

  test("a polite お is left out", () => {
    expect(meaning("古いお寺", "お寺")).toBe("temple");
    // As the list of words that belong together asks, for what it put together itself.
    expect(lookup({ surface: "お寺", base: "お寺", reading: "", romaji: "", pos: "名詞" })).toEqual([]);
  });

  test("a word it does not have at all stays without one", () => {
    expect(lookup(word("猫が食べる", "食べる"))).toEqual([]);
  });
});
