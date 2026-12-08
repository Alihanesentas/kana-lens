export type Kanji = { char: string; meanings: string[]; on: string[]; kun: string[]; strokes: number };

export type KanjidicCharacter = {
  literal: string;
  misc: { strokeCounts: number[] };
  readingMeaning: {
    groups: { readings: { type: string; value: string }[]; meanings: { lang: string; value: string }[] }[];
  } | null;
};

export function toKanji(characters: KanjidicCharacter[]): Kanji[] {
  return characters.flatMap((character) => {
    const groups = character.readingMeaning?.groups ?? [];
    const readings = groups.flatMap((g) => g.readings);
    const of = (type: string) => readings.filter((r) => r.type === type).map((r) => r.value).slice(0, 3);
    const meanings = groups.flatMap((g) => g.meanings.filter((m) => m.lang === "en").map((m) => m.value));
    if (meanings.length === 0) return [];
    return [
      {
        char: character.literal,
        meanings: meanings.slice(0, 3),
        on: of("ja_on"),
        kun: of("ja_kun"),
        strokes: character.misc.strokeCounts[0] ?? 0,
      },
    ];
  });
}

export function createKanjiLookup(list: Kanji[]): (char: string) => Kanji | undefined {
  const index = new Map(list.map((kanji) => [kanji.char, kanji]));
  return (char) => index.get(char);
}
