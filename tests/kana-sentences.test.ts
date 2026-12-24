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


describe("nouns of one sound", () => {
  let all: Splitter;
  beforeAll(async () => {
    all = await loadWordSplitter("node_modules/kuromoji/dict");
    all.learn([entry("友達", "ともだち"), entry("痛い", "いたい"), entry("飢餓", "きが"), entry("回避", "かいひ"), entry("掃除", "そうじ"), entry("肉", "にく"), entry("似合う", "にあう")]);
  }, 30_000);
  const cut = (text: string) => all(text).map((w) => `${w.surface}/${w.pos}`);

  test.each([
    ["めがいたい", ["め/名詞", "が/助詞", "いたい/形容詞"]],
    ["てをあらう", ["て/名詞", "を/助詞", "あらう/動詞"]],
    ["きがたかい", ["き/名詞", "が/助詞", "たかい/形容詞"]],
    ["あかいひ", ["あかい/形容詞", "ひ/名詞"]],
    ["えをかく", ["え/名詞", "を/助詞", "かく/動詞"]],
    ["はやくねる", ["はやく/形容詞", "ねる/動詞"]],
    ["へやをそうじする", ["へや/名詞", "を/助詞", "そうじ/名詞", "する/動詞"]],
    ["にくをたべる", ["にく/名詞", "を/助詞", "たべる/動詞"]],
    ["とりにくをかう", ["とりにく/名詞", "を/助詞", "かう/動詞"]],
    ["ともだちにあう", ["ともだち/名詞", "に/助詞", "あう/動詞"]],
    ["こどもがなく", ["こども/名詞", "が/助詞", "なく/動詞"]],
    ["むいかとようか", ["むいか/名詞", "と/助詞", "ようか/名詞"]],
  ])("are found in %s", (text, expected) => expect(cut(text)).toEqual(expected));

  test("leave particles and endings as they are", () => {
    expect(cut("わたしはみて、きました")).toEqual(["わたし/名詞", "は/助詞", "み/動詞", "て/助詞", "、/記号", "き/動詞", "まし/助動詞", "た/助動詞"]);
    expect(cut("よくにあう")).toContain("にあう/動詞");
  });
});
