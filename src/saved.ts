export type Store = Pick<Storage, "getItem" | "setItem">;

// `box` counts how many times in a row the word was known; `due` is when it is asked next,
// in milliseconds since 1970. A word never reviewed has neither and is due at once.
export type SavedWord = { surface: string; reading: string; romaji: string; meaning: string; box?: number; due?: number };

const KEY = "saved";

const DAY = 24 * 60 * 60 * 1000;
// Days until a word is asked again after it was known once, twice, three times and so on.
const INTERVALS = [1, 3, 7, 14, 30, 90];

const isSavedWord = (value: unknown): value is SavedWord => {
  if (typeof value !== "object" || value === null) return false;
  const word = value as Record<string, unknown>;
  return (
    ["surface", "reading", "romaji", "meaning"].every((k) => typeof word[k] === "string") &&
    ["box", "due"].every((k) => word[k] === undefined || typeof word[k] === "number")
  );
};

// Words the reader chose to keep, stored on the device, newest first.
export function savedWords(store: Store) {
  let words: SavedWord[] = [];
  // What the store held when it was last read or written here.
  let seen: string | null = null;
  // Another tab may have changed the list since, and writing the one kept here would undo that.
  function reload() {
    try {
      const stored = store.getItem(KEY);
      if (stored === null || stored === seen) return;
      seen = stored;
      const saved: unknown = JSON.parse(stored);
      if (Array.isArray(saved)) words = saved.filter(isSavedWord);
    } catch {
      // A broken entry is replaced by the next word saved.
    }
  }
  reload();
  // Told of every change, and of the word when one was just saved.
  const listeners: ((added?: SavedWord) => void)[] = [];

  function write(next: SavedWord[], added?: SavedWord) {
    words = next;
    try {
      const list = JSON.stringify(words);
      store.setItem(KEY, list);
      seen = list;
    } catch (error) {
      // Private browsing can refuse to store; the list still works until the page closes.
      console.error(error);
    }
    listeners.forEach((listener) => listener(added));
  }

  return {
    list: () => words,
    has: (surface: string) => words.some((w) => w.surface === surface),
    toggle(word: SavedWord) {
      // Whether to save or remove it goes by what the page shows.
      const shown = words.some((w) => w.surface === word.surface);
      reload();
      const others = words.filter((w) => w.surface !== word.surface);
      if (shown) write(others);
      else write([words.find((w) => w.surface === word.surface) ?? word, ...others], word);
    },
    // Several at once, before the older ones; a word already here is left as it is. Gives how many were added.
    addAll(list: SavedWord[]): number {
      reload();
      const missing = list.filter((word) => !words.some((w) => w.surface === word.surface));
      if (missing.length > 0) write([...missing, ...words]);
      return missing.length;
    },
    remove(surface: string) {
      reload();
      write(words.filter((w) => w.surface !== surface));
    },
    // The words to ask now.
    due: (now = Date.now()) => words.filter((w) => (w.due ?? 0) <= now),
    // When the first word not yet due comes up.
    next(now = Date.now()): number | undefined {
      const later = words.map((w) => w.due ?? 0).filter((due) => due > now);
      return later.length > 0 ? Math.min(...later) : undefined;
    },
    // A known word waits longer each time; a missed one starts over and is due at once.
    answer(surface: string, knew: boolean, now = Date.now()) {
      reload();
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
      reload();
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
    onChange: (listener: (added?: SavedWord) => void) => void listeners.push(listener),
  };
}

export type SavedWords = ReturnType<typeof savedWords>;

// The saved words as a file, to keep elsewhere or to take to another device.
export const backup = (words: SavedWord[]) => JSON.stringify({ kanaLens: 1, saved: words });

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
