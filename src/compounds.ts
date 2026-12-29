// What several words mean together on signs, menus and in the news: 立入禁止, 食べ放題, 直射日光. There are
// far more of these than common words, so they are kept in small files by their first character.
import type { Entry } from "./dictionary";
import type { Word } from "./words";

export const FILES = 256;
export const fileOf = (written: string): number => (written.codePointAt(0) ?? 0) % FILES;

// How a compound is read and what it means, by how it is written.
export type File = Record<string, [kana: string, meaning: string]>;

// How many files are kept in memory, those used last. All of them would take some 60 MB on a phone.
export const KEPT = 48;
const LONGEST = 12;
const SPELLINGS = 2;
// 男湯 is one, but two characters with kana are mostly a word with its ending.
const ALL_KANJI = /^\p{Script=Han}{2,}$/u;

// Puts the compounds among the entries in their files. `known` tells the words that need no help.
export function compoundFiles(entries: Entry[], known: (written: string) => boolean): File[] {
  const files: File[] = Array.from({ length: FILES }, () => ({}));
  for (const { kanji, kana, meanings } of entries) {
    const wanted = kanji.filter((written) => (ALL_KANJI.test(written) || [...written].length > 2) && [...written].length <= LONGEST && !known(written));
    for (const written of wanted.slice(0, SPELLINGS)) files[fileOf(written)]![written] ??= [kana[0]!, meanings[0]!];
  }
  return files;
}

export type Compounds = {
  find: (written: string) => Entry | undefined;
  // Fetches what may start with one of these words, and answers whether anything new came.
  load: (words: Word[]) => Promise<boolean>;
};

export function compounds(base: string, fetch = globalThis.fetch): Compounds {
  const files = new Map<number, File>();
  const loading = new Map<number, Promise<boolean>>();
  const entries = new Map<string, Entry>();
  let asking = 0;
  const load = (file: number): Promise<boolean> => {
    let answer = loading.get(file);
    if (!answer) {
      answer = fetch(`${base}/${file}.json`).then(async (response) => {
        if (!response.ok) throw new Error(`Compounds request failed: ${response.status}`);
        files.set(file, (await response.json()) as File);
        return true;
      });
      loading.set(file, answer);
      const done = () => loading.delete(file);
      answer.then(done, done);
    }
    return answer;
  };
  return {
    // The same entry each time, as a list tells its rows apart by them.
    find: (written) => {
      const found = files.get(fileOf(written));
      if (!found || !Object.hasOwn(found, written)) return undefined;
      const [kana, meaning] = found[written]!;
      if (!entries.has(written)) entries.set(written, { kanji: [written], kana: [kana], meanings: [meaning] });
      return entries.get(written);
    },
    load: async (words) => {
      // One starts where another word comes right after, which no particle or ending is.
      const starts = words.filter((word, i) => i < words.length - 1 && !word.mark && word.pos !== "助詞" && word.pos !== "助動詞" && word.pos !== "記号");
      const wanted = [...new Set(starts.map((word) => fileOf(word.surface)))];
      // A map keeps its order, so those set again now are the last to go.
      for (const file of wanted) {
        const kept = files.get(file);
        if (kept && files.delete(file)) files.set(file, kept);
      }
      // The lines of a page are asked for at once, and none is let go before all of them are told.
      if (asking === 0) for (const file of [...files.keys()].slice(0, Math.max(0, files.size - KEPT))) files.delete(file);
      asking++;
      const answers = await Promise.allSettled(wanted.filter((file) => !files.has(file)).map(load));
      asking--;
      return answers.some((answer) => answer.status === "fulfilled");
    },
  };
}
