export type Script = "hiragana" | "katakana" | "kanji" | "other";

const HIRAGANA = /\p{Script=Hiragana}/u;
// Length and voicing marks are "Common" in Unicode, so they are listed explicitly.
const KATAKANA = /[\p{Script=Katakana}ーｰﾞﾟ]/u;
const KANJI = /\p{Script=Han}/u;

export function scriptOf(char: string): Script {
  if ([...char].length !== 1) {
    throw new Error("scriptOf expects a single character");
  }
  if (HIRAGANA.test(char)) return "hiragana";
  if (KATAKANA.test(char)) return "katakana";
  if (KANJI.test(char)) return "kanji";
  return "other";
}
