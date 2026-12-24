import { beforeAll, describe, expect, test } from "vitest";
import { createDictionary, meaningsOf, type Entry } from "../src/dictionary";
import { wordsToSave } from "../src/save-all";
import { toHiragana } from "../src/script";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});
const entry = (kanji: string[], kana: string, ...meanings: string[]): Entry => ({ kanji, kana: [kana], meanings });
const lookup = createDictionary([
  entry(["書く"], "かく", "to write"),
  entry(["飲む"], "のむ", "to drink"),
  entry(["差す"], "さす", "to shine"),
  entry(["切れる"], "きれる", "to break"),
  entry(["下げる"], "さげる", "to hang", "to lower; to reduce"),
  entry(["渡す"], "わたす", "to ferry across", "to hand over; to pass"),
  entry(["急行"], "きゅうこう", "hurrying", "express (train)"),
  entry(["不可"], "ふか", "wrong; bad", "not allowed; not possible"),
  entry(["段差"], "だんさ", "difference in grades (e.g. in go, shogi, etc.)", "difference in level"),
  entry(["世", "代"], "よ", "world; society"),
  entry(["垂れ"], "だれ", "sauce"),
  entry(["誰"], "だれ", "who"),
  entry(["家"], "いえ", "house; home"),
  entry(["否"], "いえ", "no"),
  entry(["紙"], "かみ", "paper"),
  entry(["噛む"], "かむ", "to bite"),
  entry(["繰る"], "くる", "to reel"),
  entry(["振る"], "ふる", "to wave (something)"),
  entry(["降る"], "ふる", "to fall (of rain)"),
  entry(["合う"], "あう", "to come together"),
  entry(["会う"], "あう", "to meet"),
  entry(["仕舞う"], "しまう", "to finish"),
  entry(["閉まる"], "しまる", "to be shut"),
  entry(["来る"], "くる", "to come"),
]);
const of = (text: string, surface: string) => {
  const word = split(text).find((w) => w.surface === surface)!;
  return meaningsOf(word, lookup(word))[0];
};

describe("a verb means", () => {
  test.each([
    ["汗をかいた", "かい", "to sweat"],
    ["薬を飲む", "飲む", "to take (medicine)"],
    ["薬を一日三回飲んでください", "飲ん", "to take (medicine)"],
    ["傘を差して歩く", "差し", "to put up (an umbrella)"],
    ["充電が切れそう", "切れ", "to run out"],
    ["皮をむいて切る", "むい", "to peel"],
    ["電話をかける", "かける", "to make (a phone call)"],
    ["眼鏡をかけた人", "かけ", "to put on, to wear (glasses)"],
    ["お風呂に入る", "入る", "to take (a bath)"],
    ["電気をつける", "つける", "to turn on"],
    ["くすりをのむ", "のむ", "to take (medicine)"],
    ["てをふった", "ふった", "to wave; to shake"],
    ["あめがふる", "ふる", "to fall (of rain)"],
    ["だれかにあう", "あう", "to meet"],
    ["みせがしまっている", "しまって", "to be shut"],
    ["かみをきる", "かみ", "hair (on the head)"],
  ])("%s: %s, %s", (text, surface, meaning) => expect(of(text, surface)).toBe(meaning));

  test("what the dictionary says otherwise", () => {
    expect(of("水を飲む", "飲む")).toBe("to drink");
    // The medicine is bought, and water drunk.
    expect(of("薬を買って水を飲む", "飲む")).toBe("to drink");
    expect(of("手紙をかく", "かく")).toBe("to write");
  });

  test("the same when it is saved", () => {
    const words = split("汗をかいた");
    expect(wordsToSave(words, lookup).find((w) => w.surface === "かく")).toMatchObject({ reading: "カク", meaning: "to sweat" });
  });
});

test.each([
  ["値段を下げる", "下げる", "to lower; to reduce"],
  ["資料を渡す", "渡す", "to hand over; to pass"],
  ["急行に乗る", "急行", "express (train)"],
  ["返品不可", "不可", "not allowed; not possible"],
  ["段差に注意", "段差", "difference in level"],
  ["いえに帰る", "いえ", "house; home"],
  ["かみに書く", "かみ", "paper"],
  ["くる", "くる", "to come"],
  ["二十代の女性", "代", "-ties: years of one’s age or of a century (二十代: twenties)"],
  ["残業代が出ない", "代", "charge; fee; cost"],
])("in %s %s is mostly %s", (text, surface, meaning) => expect(of(text, surface)).toBe(meaning));

test.each([
  ["米を炊く", "こめをたく"],
  ["米", "こめ"],
  ["表に出る", "おもてにでる"],
  ["表を見る", "ひょうをみる"],
  ["お米を買う", "おこめをかう"],
  ["米大統領が来日した", "べいだいとうりょうがらいにちした"],
])("%s is read %s", (text, kana) => expect(toHiragana(split(text).map((w) => w.reading).join(""))).toBe(kana));

test("だれ asks who, and is no sauce", () => {
  const word: Word = { surface: "だれ", base: "だれ", reading: "ダレ", romaji: "dare", pos: "名詞", detail: "代名詞" };
  expect(meaningsOf(word, lookup(word))[0]).toBe("who");
});
