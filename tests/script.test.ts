import { describe, expect, test } from "vitest";
import { scriptOf } from "../src/script";

describe("scriptOf", () => {
  test.each([
    // first and last characters of each range
    ["ぁ", "hiragana"],
    ["ゖ", "hiragana"],
    ["ゟ", "hiragana"],
    ["ァ", "katakana"],
    ["ヺ", "katakana"],
    ["ヿ", "katakana"],
    ["一", "kanji"],
    ["鿿", "kanji"],
    // special cases
    ["ー", "katakana"], // long vowel mark
    ["ｱ", "katakana"], // half-width
    ["ｰ", "katakana"],
    ["ﾞ", "katakana"],
    ["々", "kanji"], // repetition mark
    ["㐀", "kanji"], // kanji extension block
    ["𠮟", "kanji"], // kanji taking two UTF-16 code units
    // non-letters inside Japanese blocks
    ["・", "other"],
    ["゠", "other"],
    ["。", "other"],
    ["「", "other"],
    // not Japanese
    ["a", "other"],
    ["ş", "other"],
    ["5", "other"],
    ["５", "other"],
    [" ", "other"],
    ["한", "other"],
    ["😀", "other"],
  ])("%s → %s", (char, expected) => {
    expect(scriptOf(char)).toBe(expected);
  });

  test.each(["", "ああ", "aア"])("throws on input that is not one character: '%s'", (input) => {
    expect(() => scriptOf(input)).toThrow("single character");
  });
});

describe("scriptOf at range edges", () => {
  test.each([
    // last characters of the kanji extension blocks
    ["\u{4DBF}", "kanji"],
    ["\u{2A6DF}", "kanji"],
    // just outside the ranges
    ["\u{3040}", "other"],
    ["\u{3097}", "other"],
    ["\u{3100}", "other"],
    ["\u{4DC0}", "other"],
    ["\u{A000}", "other"],
  ])("%s → %s", (char, expected) => {
    expect(scriptOf(char)).toBe(expected);
  });
});
