// Punctuation has no card, but it parts words: 東京、大阪 are two places and no compound.
import type { Word } from "./words";

// The words without the marks between them, each keeping the marks that came right after it.
export function withoutMarks(words: Word[]): Word[] {
  const kept: Word[] = [];
  for (const word of words) {
    const last = kept.at(-1);
    if (word.pos !== "記号") kept.push(word);
    else if (last) kept[kept.length - 1] = { ...last, mark: (last.mark ?? "") + word.surface };
  }
  return kept;
}

// 「東京」の goes on after its bracket; after anything else something new starts.
export const isCut = (word: Word) => /[^」』）)】〉》]/.test(word.mark ?? "");

export const endsSentence = (word: Word) => /[。．！？!?\n]/.test(word.mark ?? "");

// The words of each sentence on their own.
export function sentencesOf(words: Word[]): Word[][] {
  const sentences: Word[][] = [[]];
  words.forEach((word, i) => {
    sentences.at(-1)!.push(word);
    if (endsSentence(word) && i < words.length - 1) sentences.push([]);
  });
  return sentences;
}
