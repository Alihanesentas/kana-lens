// Saving the words of a text in one go, in place of card by card.
import { meaningsOf, type Entry } from "./dictionary";
import { action } from "./dom";
import { toRomaji } from "./romaji";
import type { SavedWord, SavedWords } from "./saved";
import { sentenceAround } from "./seen-in";
import { toKatakana } from "./script";
import type { Word } from "./words";

// Particles and endings are learned as grammar; numbers, helpers after て and suffixes mean little alone.
const GRAMMAR = ["助詞", "助動詞", "記号", "接頭詞", "フィラー"];
const LEANING = ["非自立", "接尾", "数"];

const shared = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
};

// The dictionary form with its own reading: 開い (アイ) is 開く read あく and not ひらく.
function inDictionaryForm(word: Word, entries: Entry[]): SavedWord | undefined {
  const readings = entries.flatMap((entry) => entry.kana.map((kana) => ({ reading: toKatakana(kana), meaning: entry.meanings[0] ?? "" })));
  if (readings.length === 0) return undefined;
  if (word.base === word.surface) return { surface: word.surface, reading: word.reading, romaji: word.romaji, meaning: meaningsOf(word, entries)[0]! };
  const best = readings.reduce((a, b) => (shared(b.reading, word.reading) > shared(a.reading, word.reading) ? b : a));
  return { surface: word.base, reading: best.reading, romaji: toRomaji(best.reading), meaning: word.meaning ?? best.meaning };
}

// Each with the sentence of the text it stands in, when there is a text.
export function wordsToSave(words: Word[], lookup: (word: Word) => Entry[], text = ""): SavedWord[] {
  const found = new Map<string, SavedWord>();
  for (const word of words) {
    if (GRAMMAR.includes(word.pos) || LEANING.includes(word.detail ?? "")) continue;
    const saved = inDictionaryForm(word, lookup(word));
    if (!saved?.meaning || found.has(saved.surface)) continue;
    const sentence = sentenceAround(text, word.surface);
    found.set(saved.surface, sentence ? { ...saved, sentence } : saved);
  }
  return [...found.values()];
}

// Shows whether the word a save button is for is saved.
export const showSaved = (button: HTMLElement, saved: Pick<SavedWords, "has">) => button.setAttribute("aria-pressed", String(saved.has(button.dataset.save!)));

// One word is saved from its card.
export function saveAllButton(text: string, words: Word[], lookup: (word: Word) => Entry[], saved: SavedWords): HTMLButtonElement | undefined {
  const missing = wordsToSave(words, lookup, text).filter((word) => !saved.has(word.surface));
  if (missing.length < 2) return undefined;
  const button = action(`Save ${missing.length} words`, () => {
    const added = saved.addAll(missing);
    button.textContent = `${added} ${added === 1 ? "word" : "words"} saved`;
    button.disabled = true;
  }, "toggle save-all");
  return button;
}
