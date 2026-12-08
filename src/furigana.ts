import { scriptOf } from "./script";

export type Ruby = { text: string; ruby?: string };

// 々 repeats the kanji before it, so it is read like one.
const isKanji = (char: string) => char === "々" || scriptOf(char) === "kanji";

// Katakana sits 0x60 code points above hiragana.
export const toHiragana = (text: string) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Splits a word so that each run of kanji carries its own part of the reading.
export function furigana(surface: string, reading: string): Ruby[] {
  const chars = [...surface];
  const spoken = toHiragana(reading);
  if (!chars.some(isKanji) || [...spoken].some(isKanji)) return [{ text: surface }];

  const runs: { text: string; kanji: boolean }[] = [];
  for (const char of chars) {
    const last = runs.at(-1);
    if (last && last.kanji === isKanji(char)) last.text += char;
    else runs.push({ text: char, kanji: isKanji(char) });
  }

  const pattern = runs.map((r) => (r.kanji ? "(.+?)" : escape(toHiragana(r.text)))).join("");
  const match = new RegExp(`^${pattern}$`, "u").exec(spoken);
  if (!match) return [{ text: surface, ruby: spoken }];
  let group = 1;
  return runs.map((r) => (r.kanji ? { text: r.text, ruby: match[group++]! } : { text: r.text }));
}
