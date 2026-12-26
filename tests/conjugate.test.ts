import { describe, expect, test } from "vitest";
import { conjugate } from "../src/conjugate";

const forms = (base: string, type: string, pos = "動詞") =>
  conjugate(base, type, pos)?.map((f) => f.form);

describe("conjugating verbs", () => {
  test.each([
    ["食べる", "一段", ["食べる", "食べます", "食べない", "食べた", "食べて"]],
    ["書く", "五段・カ行イ音便", ["書く", "書きます", "書かない", "書いた", "書いて"]],
    ["行く", "五段・カ行促音便", ["行く", "行きます", "行かない", "行った", "行って"]],
    ["泳ぐ", "五段・ガ行", ["泳ぐ", "泳ぎます", "泳がない", "泳いだ", "泳いで"]],
    ["話す", "五段・サ行", ["話す", "話します", "話さない", "話した", "話して"]],
    ["待つ", "五段・タ行", ["待つ", "待ちます", "待たない", "待った", "待って"]],
    ["死ぬ", "五段・ナ行", ["死ぬ", "死にます", "死なない", "死んだ", "死んで"]],
    ["遊ぶ", "五段・バ行", ["遊ぶ", "遊びます", "遊ばない", "遊んだ", "遊んで"]],
    ["飲む", "五段・マ行", ["飲む", "飲みます", "飲まない", "飲んだ", "飲んで"]],
    ["帰る", "五段・ラ行", ["帰る", "帰ります", "帰らない", "帰った", "帰って"]],
    ["買う", "五段・ワ行促音便", ["買う", "買います", "買わない", "買った", "買って"]],
    ["問う", "五段・ワ行ウ音便", ["問う", "問います", "問わない", "問うた", "問うて"]],
    ["くださる", "五段・ラ行特殊", ["くださる", "くださいます", "くださらない", "くださった", "くださって"]],
    ["ある", "五段・ラ行", ["ある", "あります", "ない", "あった", "あって"]],
    ["する", "サ変・スル", ["する", "します", "しない", "した", "して"]],
    ["来る", "カ変・来ル", ["来る", "来ます", "来ない", "来た", "来て"]],
    ["くる", "カ変・クル", ["くる", "きます", "こない", "きた", "きて"]],
  ])("%s (%s)", (base, type, expected) => {
    expect(forms(base, type)).toEqual(expected);
  });

  // Alone, without a sentence around them, the tokenizer takes these for godan verbs.
  test.each([
    ["する", "五段・ラ行", ["する", "します", "しない", "した", "して"]],
    ["くる", "五段・ラ行", ["くる", "きます", "こない", "きた", "きて"]],
    ["いる", "五段・ラ行", ["いる", "います", "いない", "いた", "いて"]],
  ])("%s standing alone", (base, type, expected) => {
    expect(forms(base, type)).toEqual(expected);
  });

  test("くれる, which IPADIC gives a type of its own", () => {
    expect(forms("くれる", "一段・クレル")).toEqual(["くれる", "くれます", "くれない", "くれた", "くれて"]);
  });

  test.each([
    ["演ずる", ["演ずる", "演じます", "演じない", "演じた", "演じて"]],
    ["信ずる", ["信ずる", "信じます", "信じない", "信じた", "信じて"]],
  ])("%s, whose する has become ずる", (base, expected) => {
    expect(forms(base, "サ変・−ズル")).toEqual(expected);
  });

  test("ゆく, whose past is that of いく", () => {
    expect(forms("ゆく", "五段・カ行促音便ユク")).toEqual(["ゆく", "ゆきます", "ゆかない", "いった", "いって"]);
    expect(forms("過ぎ行く", "五段・カ行促音便ユク")).toEqual(["過ぎ行く", "過ぎ行きます", "過ぎ行かない", "過ぎ行った", "過ぎ行って"]);
  });

  test.each([
    ["やってくる", "カ変・クル", ["やってくる", "やってきます", "やってこない", "やってきた", "やってきて"]],
    ["やって来る", "カ変・来ル", ["やって来る", "やって来ます", "やって来ない", "やって来た", "やって来て"]],
  ])("%s keeps what comes before 来る", (base, type, expected) => {
    expect(forms(base, type)).toEqual(expected);
  });

  test("one kanji and する: 愛さない but 達しない", () => {
    expect(forms("愛する", "サ変・−スル")).toEqual(["愛する", "愛します", "愛さない", "愛した", "愛して"]);
    expect(forms("達する", "サ変・−スル")).toEqual(["達する", "達します", "達しない", "達した", "達して"]);
  });

  test("要る written with its kanji stays a godan verb", () => {
    expect(forms("要る", "五段・ラ行")).toEqual(["要る", "要ります", "要らない", "要った", "要って"]);
  });

  test("names each form", () => {
    expect(conjugate("飲む", "五段・マ行", "動詞")!.map((f) => f.label)).toEqual([
      "dictionary",
      "polite",
      "negative",
      "past",
      "te-form",
    ]);
  });
});

describe("conjugating i-adjectives", () => {
  test.each([
    ["高い", "形容詞・アウオ段", ["高い", "高いです", "高くない", "高かった", "高くて"]],
    ["美しい", "形容詞・イ段", ["美しい", "美しいです", "美しくない", "美しかった", "美しくて"]],
    ["いい", "形容詞・イイ", ["いい", "いいです", "よくない", "よかった", "よくて"]],
    ["気持ちいい", "不変化型", ["気持ちいい", "気持ちいいです", "気持ちよくない", "気持ちよかった", "気持ちよくて"]],
    ["可愛い", "形容詞・アウオ段", ["可愛い", "可愛いです", "可愛くない", "可愛かった", "可愛くて"]],
    ["かわいい", "形容詞・イ段", ["かわいい", "かわいいです", "かわいくない", "かわいかった", "かわいくて"]],
  ])("%s", (base, type, expected) => {
    expect(forms(base, type, "形容詞")).toEqual(expected);
  });
});

describe("words that do not conjugate here", () => {
  test("give nothing", () => {
    expect(conjugate("猫", "*", "名詞")).toBeUndefined();
    expect(conjugate("ます", "特殊・マス", "助動詞")).toBeUndefined();
    expect(conjugate("ない", "形容詞・アウオ段", "形容詞")).toEqual(expect.any(Array));
    expect(conjugate("食べる", "unknown", "動詞")).toBeUndefined();
  });
});
