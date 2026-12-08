import { describe, expect, test } from "vitest";
import { groupByScript } from "../src/group";

const pairs = (text: string) => groupByScript(text).map((s) => [s.text, s.script]);

describe("groupByScript", () => {
  test("returns nothing for empty text", () => {
    expect(pairs("")).toEqual([]);
  });

  test("splits where the script changes", () => {
    expect(pairs("私はパン")).toEqual([
      ["私", "kanji"],
      ["は", "hiragana"],
      ["パン", "katakana"],
    ]);
  });

  test("keeps the long vowel mark inside a katakana word", () => {
    expect(pairs("コーヒー")).toEqual([["コーヒー", "katakana"]]);
  });

  test("groups everything that is not Japanese as other", () => {
    expect(pairs("abc 123。猫")).toEqual([
      ["abc 123。", "other"],
      ["猫", "kanji"],
    ]);
  });

  test("does not break a kanji that takes two code units", () => {
    expect(pairs("𠮟る")).toEqual([
      ["𠮟", "kanji"],
      ["る", "hiragana"],
    ]);
  });

  test("joins a separately encoded voicing mark with its kana", () => {
    expect(pairs("が")).toEqual([["が", "hiragana"]]);
  });
});

describe("groupByScript edge cases", () => {
  test("treats blank text and line breaks as other", () => {
    expect(pairs("   ")).toEqual([["   ", "other"]]);
    expect(pairs("猫\n犬")).toEqual([
      ["猫", "kanji"],
      ["\n", "other"],
      ["犬", "kanji"],
    ]);
  });

  test("keeps half-width and full-width katakana together", () => {
    expect(pairs("ｱア")).toEqual([["ｱア", "katakana"]]);
  });
});
