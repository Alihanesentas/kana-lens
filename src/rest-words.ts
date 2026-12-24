// The dictionary the app starts with has the common words only, though the word splitter knows many more,
// such as 貯める and その後. What the rest of JMdict says of those is kept in small files, and the one
// needed is fetched when a word turns up that has no meaning yet.
import type { Entry } from "./dictionary";
import type { Word } from "./words";

export const FILES = 64;

// The file a word is in goes by its first character.
export const fileOf = (written: string): number => (written.codePointAt(0) ?? 0) % FILES;

// Puts each entry in the files of those of its spellings that are wanted.
export function intoFiles(entries: Entry[], wanted: (written: string) => boolean): Entry[][] {
  const files: Entry[][] = Array.from({ length: FILES }, () => []);
  for (const entry of entries) {
    const places = new Set([...entry.kanji, ...entry.kana].filter(wanted).map(fileOf));
    for (const place of places) files[place]!.push(entry);
  }
  return files;
}

// Whether a word stands for something that the dictionary ought to tell.
const tells = (word: Word) => !["助詞", "助動詞", "記号", "フィラー"].includes(word.pos) && word.detail !== "固有名詞" && word.detail !== "数";

export type LoadRest = (words: Word[]) => Promise<boolean>;

// Fetches what the rest of the dictionary has for the words that `lookup` finds nothing for, and hands it
// to `add`. It answers whether there is now more to show. A file that cannot be had is asked for again later.
export function restLoader(base: string, lookup: (word: Word) => Entry[], add: (entries: Entry[], file: number) => void, fetch = globalThis.fetch): LoadRest {
  const files = new Map<number, Promise<void>>();
  const load = (file: number) => {
    let loading = files.get(file);
    if (!loading) {
      loading = fetch(`${base}/${file}.json`).then(async (response) => {
        if (!response.ok) throw new Error(`Words request failed: ${response.status}`);
        add((await response.json()) as Entry[], file);
      });
      files.set(file, loading);
      loading.catch(() => files.delete(file));
    }
    return loading;
  };
  return async (words) => {
    const missing = words.filter((word) => tells(word) && lookup(word).length === 0);
    if (missing.length === 0) return false;
    await Promise.allSettled([...new Set(missing.flatMap((word) => [fileOf(word.base), fileOf(word.surface)]))].map(load));
    return missing.some((word) => lookup(word).length > 0);
  };
}
