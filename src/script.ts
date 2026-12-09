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

// Katakana sits 0x60 code points above hiragana.
export const toHiragana = (text: string) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const toKatakana = (text: string) => text.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

// Kana or kanji anywhere in the text; marks such as ー and 。 alone do not count.
const WRITTEN = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
export const hasJapanese = (text: string) => WRITTEN.test(text);
