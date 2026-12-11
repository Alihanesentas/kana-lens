import { toKatakana } from "./script";
import type { Word } from "./words";

export type Entry = {
  kanji: string[];
  kana: string[];
  meanings: string[];
  particle?: string[];
  auxiliary?: string[];
};

export function createDictionary(entries: Entry[]): (word: Word) => Entry[] {
  const index = new Map<string, Entry[]>();
  for (const entry of entries) {
    for (const spelling of new Set([...entry.kanji, ...entry.kana])) {
      const list = index.get(spelling);
      if (list) list.push(entry);
      else index.set(spelling, [entry]);
    }
  }

  return (word) => {
    let found = index.get(word.base) ?? index.get(word.surface) ?? [];
    // Grammar words share their spelling with unrelated nouns, such as は and 羽.
    const role = word.pos === "助詞" ? "particle" : word.pos === "助動詞" ? "auxiliary" : null;
    if (role) {
      found = found.flatMap((e) => (e[role] ? [{ ...e, meanings: e[role] }] : []));
    }
    // Readings arrive in katakana while the dictionary mostly uses hiragana.
    const matches = (e: Entry) => e.kana.some((k) => toKatakana(k) === word.reading);
    // Sorting is stable, so the other entries keep their dictionary order.
    return [...found].sort((a, b) => Number(matches(b)) - Number(matches(a)));
  };
}
