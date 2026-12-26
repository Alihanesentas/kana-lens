export type Kanji = {
  char: string;
  meanings: string[];
  on: string[];
  kun: string[];
  strokes: number;
  // School grade 1–6, 8 for the rest of the everyday kanji, 9 and 10 for kanji used in names.
  grade?: number;
  // Rank among the 2,500 most used kanji in newspapers.
  frequency?: number;
};

export type KanjidicCharacter = {
  literal: string;
  misc: { strokeCounts: number[]; grade?: number | null; frequency?: number | null };
  readingMeaning: {
    groups: { readings: { type: string; value: string }[]; meanings: { lang: string; value: string }[] }[];
  } | null;
};

export function toKanji(characters: KanjidicCharacter[]): Kanji[] {
  return characters.flatMap((character) => {
    const groups = character.readingMeaning?.groups ?? [];
    const readings = groups.flatMap((g) => g.readings);
    const of = (type: string) => readings.filter((r) => r.type === type).map((r) => r.value).slice(0, 3);
    // KANJIDIC also lists large number units such as 10**16, which mean little to a reader.
    const meanings = groups
      .flatMap((g) => g.meanings.filter((m) => m.lang === "en").map((m) => m.value))
      .filter((m) => !m.includes("**"));
    if (meanings.length === 0) return [];
    const kanji: Kanji = {
      char: character.literal,
      meanings: meanings.slice(0, 3),
      on: of("ja_on"),
      kun: of("ja_kun"),
      strokes: character.misc.strokeCounts[0] ?? 0,
    };
    const { grade, frequency } = character.misc;
    if (grade != null) kanji.grade = grade;
    if (frequency != null) kanji.frequency = frequency;
    return [kanji];
  });
}

export function createKanjiLookup(list: Kanji[]): ((char: string) => Kanji | undefined) & { all: Kanji[] } {
  const index = new Map(list.map((kanji) => [kanji.char, kanji]));
  return Object.assign((char: string) => index.get(char), { all: list });
}
