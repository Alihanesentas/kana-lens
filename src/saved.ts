export type Store = Pick<Storage, "getItem" | "setItem">;

// `box` counts how many times in a row the word was known; `due` is when it is asked next,
// in milliseconds since 1970. A word never reviewed has neither and is due at once.
export type SavedWord = { surface: string; reading: string; romaji: string; meaning: string; box?: number; due?: number; sentence?: string };

// A word taken off the list, and where it stood.
export type Removed = { word: SavedWord; at: number };

const KEY = "saved";

const DAY = 24 * 60 * 60 * 1000;
// Days until a word is asked again after it was known once, twice, three times and so on.
const INTERVALS = [1, 3, 7, 14, 30, 90];

const isSavedWord = (value: unknown): value is SavedWord => {
  if (typeof value !== "object" || value === null) return false;
  const word = value as Record<string, unknown>;
  return (
    ["surface", "reading", "romaji", "meaning"].every((k) => typeof word[k] === "string") &&
    ["box", "due"].every((k) => word[k] === undefined || typeof word[k] === "number") &&
    (word.sentence === undefined || typeof word.sentence === "string")
  );
};

// Words the reader chose to keep, stored on the device, newest first.
export function savedWords(store: Store) {
  // What the store held when it was last read or written here.
  let seen: string | null = null;
  function read(): SavedWord[] {
    try {
      seen = store.getItem(KEY);
      const saved: unknown = JSON.parse(seen ?? "[]");
      return Array.isArray(saved) ? saved.filter(isSavedWord) : [];
    } catch {
      // A broken entry is replaced by the next word saved.
      return [];
    }
  }
  let words = read();
  let kept = true;
  // Before a change: another tab may have changed the list since, and writing the one kept here would undo that.
  // A store that refuses to write still holds what was seen, and the list here goes on.
  function catchUp() {
    try {
      const stored = store.getItem(KEY);
      if (stored !== null && stored !== seen) words = read();
    } catch {
      // The list still works until the page closes.
    }
  }
  // Told of every change, and of the word when one was just saved or taken off.
  const listeners: ((added?: SavedWord, removed?: Removed) => void)[] = [];

  function write(next: SavedWord[], added?: SavedWord, removed?: Removed) {
    words = next;
    try {
      const list = JSON.stringify(words);
      store.setItem(KEY, list);
      seen = list;
      kept = true;
    } catch (error) {
      // Private browsing can refuse to store; the list still works until the page closes.
      console.error(error);
      kept = false;
    }
    listeners.forEach((listener) => listener(added, removed));
  }

  function remove(surface: string): Removed | undefined {
    catchUp();
    const at = words.findIndex((w) => w.surface === surface);
    if (at < 0) return undefined;
    const removed = { word: words[at]!, at };
    write(words.filter((_, i) => i !== at), undefined, removed);
    return removed;
  }

  return {
    list: () => words,
    has: (surface: string) => words.some((w) => w.surface === surface),
    // Whether the last change was stored, and will be here the next time.
    kept: () => kept,
    toggle(word: SavedWord) {
      // Whether to save or remove it goes by what the page shows.
      if (words.some((w) => w.surface === word.surface)) return void remove(word.surface);
      catchUp();
      const others = words.filter((w) => w.surface !== word.surface);
      write([words.find((w) => w.surface === word.surface) ?? word, ...others], word);
    },
    // Takes back a removal, with what was learned of the word.
    putBack({ word, at }: Removed) {
      catchUp();
      if (!words.some((w) => w.surface === word.surface)) write([...words.slice(0, at), word, ...words.slice(at)]);
    },
    // Reads the list again after another tab has changed it.
    reload() {
      words = read();
      listeners.forEach((listener) => listener());
    },
    // Several at once, before the older ones; a word already here is left as it is. Gives how many were added.
    addAll(list: SavedWord[]): number {
      catchUp();
      const missing = list.filter((word) => !words.some((w) => w.surface === word.surface));
      if (missing.length > 0) write([...missing, ...words]);
      return missing.length;
    },
    remove,
    // The words to ask now.
    due: (now = Date.now()) => words.filter((w) => (w.due ?? 0) <= now),
    // When the first word not yet due comes up.
    next(now = Date.now()): number | undefined {
      const later = words.map((w) => w.due ?? 0).filter((due) => due > now);
      return later.length > 0 ? Math.min(...later) : undefined;
    },
    // A known word waits longer each time; a missed one starts over and is due at once.
    answer(surface: string, knew: boolean, now = Date.now()) {
      catchUp();
      write(
        words.map((w) => {
          if (w.surface !== surface) return w;
          const box = knew ? Math.min((w.box ?? 0) + 1, INTERVALS.length) : 0;
          return { ...w, box, due: now + (box > 0 ? INTERVALS[box - 1]! * DAY : 0) };
        }),
      );
    },
    // Words from a backup are added after the others; a word already here keeps its own progress.
    // Gives how many were added.
    restore(list: unknown[]): number {
      catchUp();
      const known = new Set(words.map((w) => w.surface));
      const missing: SavedWord[] = [];
      for (const word of list.filter(isSavedWord)) {
        if (known.has(word.surface)) continue;
        known.add(word.surface);
        missing.push(word);
      }
      if (missing.length > 0) write([...words, ...missing]);
      return missing.length;
    },
    onChange: (listener: (added?: SavedWord, removed?: Removed) => void) => void listeners.push(listener),
  };
}

export type SavedWords = ReturnType<typeof savedWords>;

// The saved words as a file, to keep elsewhere or to take to another device.
// `learned` is what else was learned, such as the kanji marked as known.
export const backup = (words: SavedWord[], learned?: object) => JSON.stringify({ kanaLens: 1, saved: words, ...(learned && { learned }) });

// The words of a backup file, or undefined when the file is not one.
export function readBackup(text: string): unknown[] | undefined {
  try {
    const file: unknown = JSON.parse(text);
    const saved = typeof file === "object" && file !== null && "kanaLens" in file && "saved" in file ? file.saved : undefined;
    return Array.isArray(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

// What else was learned, as the file has it.
export const learnedIn = (text: string): unknown => (readBackup(text) ? (JSON.parse(text) as { learned?: unknown }).learned : undefined);
