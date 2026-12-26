import type { Entry } from "./dictionary";

export type JmdictWord = {
  kanji: { text: string; common?: boolean }[];
  kana: { text: string; common?: boolean }[];
  sense: { partOfSpeech?: string[]; misc?: string[]; gloss: { text: string }[] }[];
};

const AUXILIARY = ["aux", "aux-v", "aux-adj", "cop"];

function meaningsOf(senses: JmdictWord["sense"]): string[] {
  return senses.map((sense) => sense.gloss.map((g) => g.text).join("; ")).filter(Boolean);
}

// JMdict tags each sense that is usually written in kana, "uk". The kanji of some of these are
// hardly ever seen, such as 此の for この.
function writtenInKana(word: JmdictWord): Entry["inKana"] {
  const usually = word.sense.map((s) => Boolean(s.misc?.includes("uk")));
  const times = usually.filter(Boolean).length;
  if (word.kanji.length === 0 || times === 0) return undefined;
  if (!usually[0] || times * 2 < usually.length) return "sometimes";
  return word.kanji[0]!.common ? "mostly" : "always";
}

// How common a word written with these kanji looks, by the rank of its rarest one in newspapers.
function commonness(word: JmdictWord, rankOf: (char: string) => number | undefined): number {
  const kanji = [...(word.kanji[0]?.text ?? "")].filter((char) => /\p{Script=Han}/u.test(char));
  if (kanji.length === 0) return 0;
  const rank = Math.max(...kanji.map((char) => rankOf(char) ?? Infinity));
  return rank <= 300 ? 3 : rank <= 1000 ? 2 : rank <= 2500 ? 1 : 0;
}

export function toEntries(words: JmdictWord[], rankOf: (char: string) => number | undefined = () => undefined): Entry[] {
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
    const inKana = writtenInKana(word);
    if (inKana) entry.inKana = inKana;
    // 九 can be read この, but hardly ever is.
    const rare = word.kana.filter((k) => k.common === false).map((k) => k.text);
    if (rare.length > 0 && rare.length < word.kana.length) entry.rare = rare;
    const pos = [...new Set(word.sense.flatMap((s) => s.partOfSpeech ?? []))];
    if (pos.length > 0) entry.pos = pos;
    const common = commonness(word, rankOf);
    if (common > 0) entry.common = common;
    return [entry];
  });
}
