// What was learned besides the saved words, for the backup file: the kanji marked as known and how
// well each kana is known.
import type { Store } from "./saved";

const KANJI = "known-kanji";
const KANA = { hiragana: "kana-hiragana", katakana: "kana-katakana" } as const;
const SCRIPTS = ["hiragana", "katakana"] as const;

type Streaks = Record<string, number>;
export type Learned = { kanji?: string; hiragana?: Streaks; katakana?: Streaks };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function streaksOf(value: unknown): Streaks {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number"));
}

function kept(store: Store, key: string): Streaks {
  try {
    return streaksOf(JSON.parse(store.getItem(key) ?? "{}"));
  } catch {
    return {};
  }
}

function write(store: Store, key: string, value: string): boolean {
  try {
    store.setItem(key, value);
    return true;
  } catch (error) {
    // Private browsing can refuse to store.
    console.error(error);
    return false;
  }
}

const kanjiOf = (value: unknown) => (typeof value === "string" ? [...value].filter((char) => /\p{Script=Han}/u.test(char)) : []);

export function learnedSoFar(store: Store): Learned | undefined {
  const learned: Learned = {};
  const kanji = store.getItem(KANJI);
  if (kanji) learned.kanji = kanji;
  for (const script of SCRIPTS) {
    const streaks = kept(store, KANA[script]);
    if (Object.keys(streaks).length > 0) learned[script] = streaks;
  }
  return Object.keys(learned).length > 0 ? learned : undefined;
}

// Adds what a backup file holds to what is known here, the better of the two for each kana. Tells
// whether it brought anything new.
export function takeUp(store: Store, learned: unknown): boolean {
  if (!isRecord(learned)) return false;
  let brought = false;
  const known = new Set(store.getItem(KANJI) ?? "");
  const added = kanjiOf(learned.kanji).filter((char) => !known.has(char));
  if (added.length > 0) brought = write(store, KANJI, [...new Set([...known, ...added])].join(""));
  for (const script of SCRIPTS) {
    const here = kept(store, KANA[script]);
    const better = Object.entries(streaksOf(learned[script])).filter(([kana, streak]) => streak > (here[kana] ?? -1));
    if (better.length === 0) continue;
    brought = write(store, KANA[script], JSON.stringify({ ...here, ...Object.fromEntries(better) })) || brought;
  }
  return brought;
}
