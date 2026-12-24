import { beforeAll, describe, expect, test, vi } from "vitest";
import type { Entry } from "../src/dictionary";
import { loadWordSplitter, type Splitter } from "../src/words";

const entry = (kanji: string, ...kana: string[]): Entry => ({ kanji: [kanji], kana, meanings: [kanji] });
const words = [
  entry("水", "みず"), entry("駅", "えき"), entry("映画", "えいが"), entry("学生", "がくせい"), entry("電車", "でんしゃ"), entry("東京", "とうきょう"),
  entry("日本", "にほん", "にっぽん"), entry("日本語", "にほんご"), entry("名前", "なまえ"), entry("病院", "びょういん"), entry("時計", "とけい"),
  entry("昨日", "きのう"), entry("機能", "きのう"), entry("遺体", "いたい"), entry("痛い", "いたい"), entry("頭", "あたま"), entry("家", "いえ"), entry("蛙", "かえる"), entry("無い言葉", "ないことば"),
];
let split: Splitter;

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
  split.learn(words);
}, 30_000);

const surfaces = (text: string) => split(text).map((w) => w.surface);

describe("a sentence written in kana alone", () => {
  test.each([
    ["みずをください", ["みず", "を", "ください"]],
    ["えきはどこですか", ["えき", "は", "どこ", "です", "か"]],
    ["わたしはがくせいです", ["わたし", "は", "がくせい", "です"]],
    ["わたしのなまえはアリです", ["わたし", "の", "なまえ", "は", "アリ", "です"]],
    ["にほんごがすこしわかります", ["にほんご", "が", "すこし", "わかり", "ます"]],
    ["このでんしゃはとうきょうにいきますか", ["この", "でんしゃ", "は", "とうきょう", "に", "いき", "ます", "か"]],
    ["にほんのとけい", ["にほん", "の", "とけい"]],
  ])("is cut into its words: %s", (text, expected) => {
    expect(surfaces(text)).toEqual(expected);
  });

  test("keeps its words in kana, with how they are read", () => {
    expect(split("みずをください")[0]).toMatchObject({ surface: "みず", base: "みず", reading: "ミズ", romaji: "mizu", pos: "名詞" });
    expect(split("にほんのみず")[0]).toMatchObject({ surface: "にほん", reading: "ニホン", romaji: "nihon" });
  });

  test("takes きのう for a word that says when", () => {
    expect(split("きのうえいがをみました")[0]).toMatchObject({ surface: "きのう", detail: "副詞可能" });
  });

  test("does not take a verb or adjective known by its kana for a noun", () => {
    expect(split("あたまがいたいです").find((w) => w.surface === "いたい")).toMatchObject({ pos: "形容詞" });
    expect(split("いえにかえる").at(-1)).toMatchObject({ surface: "かえる", pos: "動詞" });
  });

  test("may hold blanks, marks and other signs", () => {
    expect(surfaces("みず、 えき！ 🍣 みず")).toEqual(["みず", "、", "えき", "！", "🍣", "みず"]);
  });
});

describe("other sentences", () => {
  test("with kanji are cut as before", async () => {
    const plain = await loadWordSplitter("node_modules/kuromoji/dict");
    for (const text of ["私は水を飲みます", "駅はどこですか", "ビールをください", "abc", ""]) expect(split(text)).toEqual(plain(text));
  });

  test("a dictionary word the splitter does not know changes nothing", () => {
    expect(() => split("ないことば")).not.toThrow();
  });
});

test("the dictionary is gone through while nothing else happens, and not in one go", async () => {
  vi.useFakeTimers();
  try {
    const slow = vi.fn((k: string) => [k]);
    const many = Array.from({ length: 1200 }, () => ({ kanji: ["水"], meanings: [], get kana() { return slow("みず"); } })) as unknown as Entry[];
    split.learn(many);
    expect(slow).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(slow.mock.calls.length).toBeLessThan(1200);
    vi.advanceTimersByTime(1000);
    expect(slow).toHaveBeenCalledTimes(1200);
  } finally {
    vi.useRealTimers();
  }
});

