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
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) words = saved.filter(isSavedWord);
  } catch {
    // A broken entry is replaced by the next word saved.
  }
  const listeners: (() => void)[] = [];

  function write(next: SavedWord[]) {
    words = next;
    try {
      store.setItem(KEY, JSON.stringify(words));
    } catch (error) {
      // Private browsing can refuse to store; the list still works until the page closes.
      console.error(error);
    }
    listeners.forEach((listener) => listener());
  }

  return {
    list: () => words,
    has: (surface: string) => words.some((w) => w.surface === surface),
    toggle(word: SavedWord) {
      write(words.some((w) => w.surface === word.surface) ? words.filter((w) => w.surface !== word.surface) : [word, ...words]);
    },
    remove: (surface: string) => write(words.filter((w) => w.surface !== surface)),
    // The words to ask now.
    due: (now = Date.now()) => words.filter((w) => (w.due ?? 0) <= now),
    // When the first word not yet due comes up.
    next(now = Date.now()): number | undefined {
      const later = words.map((w) => w.due ?? 0).filter((due) => due > now);
      return later.length > 0 ? Math.min(...later) : undefined;
    },
    // A known word waits longer each time; a missed one starts over and is due at once.
    answer(surface: string, knew: boolean, now = Date.now()) {
      write(
        words.map((w) => {
          if (w.surface !== surface) return w;
          const box = knew ? Math.min((w.box ?? 0) + 1, INTERVALS.length) : 0;
          return { ...w, box, due: now + (box > 0 ? INTERVALS[box - 1]! * DAY : 0) };
        }),
      );
    },
    onChange: (listener: () => void) => void listeners.push(listener),
  };
}

export type SavedWords = ReturnType<typeof savedWords>;
