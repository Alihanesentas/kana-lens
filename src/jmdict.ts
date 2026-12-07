import type { Entry } from "./dictionary";

export type JmdictWord = {
  kanji: { text: string }[];
  kana: { text: string }[];
  sense: { partOfSpeech?: string[]; gloss: { text: string }[] }[];
};

const AUXILIARY = ["aux", "aux-v", "aux-adj", "cop"];

function meaningsOf(senses: JmdictWord["sense"]): string[] {
  return senses.map((sense) => sense.gloss.map((g) => g.text).join("; ")).filter(Boolean);
}

export function toEntries(words: JmdictWord[]): Entry[] {
  return words.flatMap((word) => {
    const meanings = meaningsOf(word.sense);
    if (meanings.length === 0) return [];
    const entry: Entry = {
      kanji: word.kanji.map((k) => k.text),
      kana: word.kana.map((k) => k.text),
      meanings,
    };
    const tagged = (tags: string[]) =>
      meaningsOf(word.sense.filter((s) => s.partOfSpeech?.some((p) => tags.includes(p))));
    const particle = tagged(["prt"]);
    const auxiliary = tagged(AUXILIARY);
    if (particle.length) entry.particle = particle;
    if (auxiliary.length) entry.auxiliary = auxiliary;
    return [entry];
  });
}
