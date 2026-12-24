import { toKatakana } from "./script";
import { fileOf } from "./rest-words";
import type { Word } from "./words";
import { usualFirst } from "./usual-words";

export type Entry = {
  kanji: string[];
  kana: string[];
  meanings: string[];
  particle?: string[];
  auxiliary?: string[];
  // Whether a word that has kanji is written in kana all the same, which of its readings are
  // hardly used, and what kind of word it is, in JMdict's terms.
  inKana?: "always" | "mostly" | "sometimes";
  rare?: string[];
  pos?: string[];
  // How common its kanji are in newspapers, from 1 to 3; left out when one of them is seldom seen.
  common?: number;
};

// The word as it is mostly written: どこ and not 何処.
export const spelling = (entry: Entry): string =>
  (entry.inKana === "always" || entry.inKana === "mostly" ? entry.kana[0] : entry.kanji[0]) ?? entry.kana[0] ?? "";

// The kinds of the word splitter in JMdict's terms, verbs by how they conjugate.
const KINDS: [string, RegExp][] = [
  ["一段", /^v1/],
  ["五段", /^v5/],
  ["カ変", /^vk/],
  ["サ変", /^v[sz]/],
  ["形容詞", /^adj-i/],
  ["副詞", /^adv/],
  ["連体詞", /^adj-(pn|f)/],
  ["接続詞", /^conj/],
  ["感動詞", /^int/],
  ["名詞", /^(n|pn|num|ctr|adj-n)/],
];

const hasKanji = (text: string) => /\p{Script=Han}/u.test(text);

const HABIT = { always: 6, mostly: 2, sometimes: 1 };

// How likely a word written in kana is this entry, as many share their sound. この is 此の and hardly
// ever 九, and とる is 取る rather than 摂る: the more a word is used, the more meanings it has.
function likelihood(entry: Entry, word: Word): number {
  const kind = KINDS.find(([name]) => (word.conjugation ?? word.pos).startsWith(name))?.[1];
  const fits = kind !== undefined && entry.pos?.some((pos) => kind.test(pos));
  const habit = entry.kanji.length === 0 ? HABIT.always : entry.inKana ? HABIT[entry.inKana] : 0;
  // きのう that says when is 昨日 and not 機能.
  const when = word.detail === "副詞可能" && entry.pos?.includes("adv");
  return (fits ? 20 : 0) + (when ? 4 : 0) - (entry.rare?.includes(word.base) ? 10 : 0) + habit + Math.min(entry.meanings.length, 6) + (entry.common ?? 0);
}

// What some particles mean after a noun or between two sentences, when it is not what JMdict gives first.
const MEANT: Record<string, Record<string, RegExp>> = {
  と: { 格助詞: /^and;/, 並立助詞: /^and;/ },
  が: { 接続助詞: /^but;/ },
  から: { 接続助詞: /^because;/ },
};

function meantFirst(meanings: string[], word: Word): string[] {
  const meant = MEANT[word.base]?.[word.detail ?? ""];
  const first = meant && meanings.find((meaning) => meant.test(meaning));
  return first ? [first, ...meanings.filter((meaning) => meaning !== first)] : meanings;
}

// All that a word means, what it brings itself first: 三日 is three days before it is the third.
export const meaningsOf = (word: Word, entries: Entry[]): string[] => [
  ...new Set([...(word.meaning ? [word.meaning] : []), ...entries.flatMap((entry) => entry.meanings)]),
];

// How far two readings go together from their start: a conjugated form shares only that with its
// dictionary form, フッテ with フル.
function together(a: string, b: string): number {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return a === b ? Infinity : n;
}

// `add` takes in a file of the rest of the dictionary; it tells only of words that had no entry.
export type Dictionary = ((word: Word) => Entry[]) & { add: (entries: Entry[], file: number) => void };

export function createDictionary(entries: Entry[]): Dictionary {
  const index = new Map<string, Entry[]>();
  for (const entry of entries) {
    for (const spelling of new Set([...entry.kanji, ...entry.kana])) {
      const list = index.get(spelling);
      if (list) list.push(entry);
      else index.set(spelling, [entry]);
    }
  }
  const rest = new Map<string, Entry[]>();
  const add: Dictionary["add"] = (more, file) => {
    for (const entry of more) {
      for (const spelling of new Set([...entry.kanji, ...entry.kana])) {
        // The entry is in the files of its other spellings as well.
        if (index.has(spelling) || fileOf(spelling) !== file) continue;
        rest.set(spelling, [...(rest.get(spelling) ?? []), entry]);
      }
    }
  };

  const lookup = (word: Word): Entry[] => {
    let found = index.get(word.base) ?? index.get(word.surface) ?? rest.get(word.base) ?? rest.get(word.surface) ?? [];
    // Grammar words share their spelling with unrelated nouns, such as は and 羽.
    const role = word.pos === "助詞" ? "particle" : word.pos === "助動詞" ? "auxiliary" : null;
    if (role) {
      found = found.flatMap((e) => (e[role] ? [{ ...e, meanings: meantFirst(e[role], word) }] : []));
    }
    // A word that brings its own meaning is read one way only: 五分 as ごふん is no half, which is ごぶ.
    if (word.meaning && word.base === word.surface) found = found.filter((e) => e.kana.some((k) => toKatakana(k) === word.reading));
    // Readings arrive in katakana while the dictionary mostly uses hiragana.
    const conjugated = word.base !== word.surface;
    const match = (e: Entry) => {
      const longest = Math.max(0, ...e.kana.map((k) => together(toKatakana(k), word.reading)));
      return conjugated || longest === Infinity ? longest : 0;
    };
    // Written with kanji it is mostly one word, and a dictionary file from before these were told apart
    // keeps its order. Sorting is stable, so the other entries keep theirs too.
    const likely = (e: Entry) => (hasKanji(word.base) || !e.pos ? 0 : likelihood(e, word));
    const sorted = found
      .map((entry) => ({ entry, match: match(entry), likely: likely(entry) }))
      .sort((a, b) => (a.match === b.match ? b.likely - a.likely : b.match - a.match))
      .map(({ entry }) => entry);
    return role ? sorted : usualFirst(sorted, word, (written) => index.get(written) ?? []);
  };
  return Object.assign(lookup, { add });
}
