// The sentence a saved word was met in, kept with the word: it is easier to remember in its place.
import { element } from "./dom";
import type { SavedWord, SavedWords } from "./saved";

// Longer than this it is a text and no example.
const LONGEST = 120;

export function sentenceAround(text: string, surface: string): string | undefined {
  // A sentence keeps its mark and the bracket that closes it.
  const sentences = text.match(/[^。！？!?\n]*[。！？!?]*[」』）)]*/g) ?? [];
  const found = sentences.map((sentence) => sentence.trim()).find((sentence) => sentence.includes(surface));
  if (!found || found.length > LONGEST) return undefined;
  // The word and its full stop tell nothing more than the word.
  return found.replace(/[\p{P}\s]/gu, "") === surface ? undefined : found;
}

// The saved words as the cards of one text see them: what is saved there takes its sentence along.
// `written` is how the word stands in the text, where that is not how it is saved.
export type SavedHere = Omit<SavedWords, "toggle"> & { toggle: (word: SavedWord, written?: string) => void };

export function savedFrom(saved: SavedWords, text: string): SavedHere {
  return {
    ...saved,
    toggle(word, written = word.surface) {
      const sentence = sentenceAround(text, written);
      saved.toggle(sentence ? { ...word, sentence } : word);
    },
  };
}

export function seenIn(sentence: string, surface: string): HTMLElement {
  const node = element("p", "", "seen-in");
  node.lang = "ja";
  const at = sentence.indexOf(surface);
  if (at < 0) node.append(sentence);
  else node.append(sentence.slice(0, at), element("mark", surface), sentence.slice(at + surface.length));
  return node;
}
