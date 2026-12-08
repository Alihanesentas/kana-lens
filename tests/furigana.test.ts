import { describe, expect, test } from "vitest";
import { furigana } from "../src/furigana";

describe("placing readings over kanji", () => {
  test("puts the whole reading over a word written only in kanji", () => {
    expect(furigana("東京", "トウキョウ")).toEqual([{ text: "東京", ruby: "とうきょう" }]);
  });

  test("leaves the kana ending of a word bare", () => {
    expect(furigana("食べる", "タベル")).toEqual([{ text: "食", ruby: "た" }, { text: "べる" }]);
  });

  test("leaves kana at the start and in the middle bare", () => {
    expect(furigana("お茶", "オチャ")).toEqual([{ text: "お" }, { text: "茶", ruby: "ちゃ" }]);
    expect(furigana("取り扱い", "トリアツカイ")).toEqual([
      { text: "取", ruby: "と" },
      { text: "り" },
      { text: "扱", ruby: "あつか" },
      { text: "い" },
    ]);
  });

  test("matches katakana in the word against the reading", () => {
    expect(furigana("ガス代", "ガスダイ")).toEqual([{ text: "ガス" }, { text: "代", ruby: "だい" }]);
  });

  test("needs no reading for a word without kanji", () => {
    expect(furigana("コーヒー", "コーヒー")).toEqual([{ text: "コーヒー" }]);
    expect(furigana("ねこ", "ネコ")).toEqual([{ text: "ねこ" }]);
  });

  test("puts the reading over the whole word when the kana do not line up", () => {
    expect(furigana("今日は", "キョウワ")).toEqual([{ text: "今日は", ruby: "きょうわ" }]);
  });

  test("shows no reading when there is none", () => {
    expect(furigana("鬱", "鬱")).toEqual([{ text: "鬱" }]);
  });
});
