// English to Japanese through the English meanings of the dictionary, forgiving small typing mistakes.
import type { Entry } from "./dictionary";

// "To eat" and "cat (esp. the domestic cat)" are looked for as "eat" and "cat".
function clean(text: string): string {
  let plain = text.toLowerCase();
  // Brackets can sit inside brackets: "dog (Canis (lupus) familiaris)".
  while (/\([^()]*\)/.test(plain)) plain = plain.replace(/\([^()]*\)/g, " ");
  return plain.replace(/[()]/g, " ").replace(/\s+/g, " ").trim().replace(/^to /, "");
}

// How many letters must change to turn one word into the other, or `most + 1` once that is passed.
function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...next) > most) return most + 1;
    row = next;
  }
  return row[b.length]!;
}

// A word found inside a longer meaning ranks as if it came later, the more so the longer the meaning.
// English puts the main word last, so "railway station" is a station and "station master" is not.
function inside(gloss: string, query: string): number {
  const extra = gloss.split(" ").length - query.split(" ").length;
  return gloss.endsWith(query) ? 5 + 3 * extra : 10 + 5 * extra;
}

// Short words are too close to each other to guess at.
const allowed = (word: string) => (word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0);

type Gloss = { text: string; rank: number };
type Options = { limit?: number; frequency?: (char: string) => number | undefined };

// How common a word looks: its rarest kanji's rank in newspapers. Loanwords in katakana come after
// native words, as a learner more often wants the native one.
function commonness(entry: Entry, frequency?: (char: string) => number | undefined): number {
  const written = entry.kanji[0] ?? entry.kana[0] ?? "";
  const kanji = [...written].filter((c) => /\p{Script=Han}/u.test(c));
  if (kanji.length > 0) return Math.max(...kanji.map((c) => frequency?.(c) ?? 3000));
  return /\p{Script=Katakana}/u.test(written) ? 2600 : 800;
}

export function createReverseDictionary(entries: Entry[], { limit = 8, frequency }: Options = {}): (english: string) => Entry[] {
  // A meaning ranks higher when it comes early and says little else: "to eat" before "to eat; to drink; to smoke".
  const items = entries.map((entry) => {
    const glosses: Gloss[] = entry.meanings.flatMap((meaning, sense) => {
      const parts = meaning.split(";");
      // A note in brackets marks a narrower use: "school (of painting)".
      return parts.map((gloss, i) => ({
        text: clean(gloss),
        rank: sense * 100 + Math.min(i, 9) * 10 + Math.min(parts.length - 1, 3) + (gloss.includes("(") ? 1 : 0),
      }));
    });
    return { entry, glosses, common: commonness(entry, frequency) };
  });
  const vocabulary = new Map<string, Map<number, number>>();
  items.forEach(({ glosses }, i) => {
    for (const { text, rank } of glosses) {
      for (const word of text.split(/[^a-z]+/)) {
        if (word.length < 3) continue;
        const found = vocabulary.get(word) ?? new Map<number, number>();
        found.set(i, Math.min(found.get(i) ?? Infinity, rank + (text === word ? 0 : inside(text, word))));
        vocabulary.set(word, found);
      }
    }
  });

  return (english) => {
    const query = clean(english);
    if (!query) return [];
    const scores = new Map<number, number>();
    // How well it matches first, then where the meaning stands, then how common the word is.
    const score = (i: number, match: number, rank: number) => {
      const total = match * 1e9 + rank * 500 + items[i]!.common;
      if (total < (scores.get(i) ?? Infinity)) scores.set(i, total);
    };
    const whole = new RegExp(`(^|[^a-z])${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`);
    items.forEach(({ glosses }, i) => {
      for (const gloss of glosses) {
        if (gloss.text === query) score(i, 0, gloss.rank);
        else if (whole.test(gloss.text)) score(i, 0, gloss.rank + inside(gloss.text, query));
      }
    });
    // Only when nothing matches as written: words that start with the query or are spelled close to it.
    if (scores.size === 0 && !query.includes(" ") && query.length >= 4) {
      for (const [word, found] of vocabulary) {
        const match = word.startsWith(query) ? 1 : 1 + distance(query, word, allowed(query));
        if (match > 1 + allowed(query)) continue;
        for (const [i, rank] of found) score(i, match, rank);
      }
    }
    return [...scores]
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
      .slice(0, limit)
      .map(([i]) => items[i]!.entry);
  };
}
