import { describe, expect, test } from "vitest";
import { toRomaji } from "../src/romaji";

describe("toRomaji", () => {
  test.each([
    // every basic row
    ["あいうえお", "aiueo"],
    ["かきくけこ", "kakikukeko"],
    ["がぎぐげご", "gagigugego"],
    ["さしすせそ", "sashisuseso"],
    ["ざじずぜぞ", "zajizuzezo"],
    ["たちつてと", "tachitsuteto"],
    ["だぢづでど", "dajizudedo"],
    ["なにぬねの", "naninuneno"],
    ["はひふへほ", "hahifuheho"],
    ["ばびぶべぼ", "babibubebo"],
    ["ぱぴぷぺぽ", "papipupepo"],
    ["まみむめも", "mamimumemo"],
    ["やゆよ", "yayuyo"],
    ["らりるれろ", "rarirurero"],
    ["わゐゑをん", "wawiwewon"],
    // contracted sounds
    ["きゃきゅきょ", "kyakyukyo"],
    ["しゃしゅしょ", "shashusho"],
    ["ちゃちゅちょ", "chachucho"],
    ["じゃじゅじょ", "jajujo"],
    ["りょこう", "ryokou"],
    // doubled consonant
    ["がっこう", "gakkou"],
    ["ざっし", "zasshi"],
    ["まっちゃ", "matcha"],
    ["あっ", "a"],
    // n before a vowel or y
    ["こんや", "kon'ya"],
    ["れんあい", "ren'ai"],
    ["こんにちは", "konnichiha"], // particle reading needs word splitting
    // katakana
    ["コーヒー", "koohii"],
    ["ファイル", "fairu"],
    ["パーティー", "paatii"],
    ["チェック", "chekku"],
    ["ヴァイオリン", "vaiorin"],
    ["ｺｰﾋｰ", "koohii"],
    // left as they are
    ["", ""],
    ["abc 123。", "abc 123。"],
    ["ＡＢ", "ＡＢ"],
    ["日ほん", "日hon"],
    ["ー", "ー"],
  ])("%s → %s", (kana, expected) => {
    expect(toRomaji(kana)).toBe(expected);
  });

  test("converts every hiragana and katakana letter", () => {
    const letters: string[] = [];
    for (let code = 0x3041; code <= 0x3096; code++) {
      if (code === 0x3063) continue; // small tsu has no sound alone
      letters.push(String.fromCodePoint(code), String.fromCodePoint(code + 0x60));
    }
    expect(letters.filter((c) => !/^[a-z]+$/.test(toRomaji(c)))).toEqual([]);
  });
});

describe("toRomaji edge cases", () => {
  test.each([
    ["っっか", "kka"],
    ["っあ", "a"],
    ["んー", "nー"],
  ])("%s → %s", (kana, expected) => {
    expect(toRomaji(kana)).toBe(expected);
  });
});
