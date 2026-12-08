export type Store = Pick<Storage, "getItem" | "setItem">;

export type SavedWord = { surface: string; reading: string; romaji: string; meaning: string };

const KEY = "saved";

const isSavedWord = (value: unknown): value is SavedWord =>
  typeof value === "object" &&
  value !== null &&
  ["surface", "reading", "romaji", "meaning"].every((k) => typeof (value as Record<string, unknown>)[k] === "string");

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
    onChange: (listener: () => void) => void listeners.push(listener),
  };
}

export type SavedWords = ReturnType<typeof savedWords>;
