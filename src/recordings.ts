// Chooses the common words whose sounds are recorded beforehand (scripts/record-words.ts), so the
// voice plays them at once. A word is recorded as its card's listen button says it, and kept under
// how it is said, which is what the voice looks it up by.
import type { Entry } from "./dictionary";
import { sentenceSounds } from "./phonemes";
import type { Word } from "./words";

export function wordsToRecord(entries: Entry[], split: (text: string) => Word[]): { text: string; sounds: string }[] {
  const seen = new Set<string>();
  const words: { text: string; sounds: string }[] = [];
  for (const entry of entries) {
    const written = entry.kanji[0] ?? entry.kana[0];
    if (!written) continue;
    for (const word of split(written)) {
      if (word.pos === "記号") continue;
      const text = word.spoken ?? word.surface;
      const sounds = sentenceSounds(split(text));
      if (!sounds || seen.has(sounds)) continue;
      seen.add(sounds);
      words.push({ text, sounds });
    }
  }
  return words;
}
