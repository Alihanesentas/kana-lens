import { describe, expect, test } from "vitest";
import type { Entry } from "../src/dictionary";
import { wordsToRecord } from "../src/recordings";
import type { Word } from "../src/words";

const entry = (kanji: string[], kana: string[]): Entry => ({ kanji, kana, meanings: [] });
const word = (surface: string, pronunciation: string, pos = "名詞", spoken?: string): Word => ({
  surface, base: surface, reading: pronunciation, romaji: "", pos, pronunciation, spoken,
});
// A splitter that knows a few words; kana is read as it is written.
const known: Record<string, Word[]> = {
  猫: [word("猫", "ネコ", "名詞", "ネコ")],
  ネコ: [word("ネコ", "ネコ")],
  ねこ: [word("ねこ", "ネコ", "名詞", "ネコ")],
  食べ物: [word("食べ物", "タベモノ", "名詞", "タベモノ")],
  タベモノ: [word("タベモノ", "タベモノ")],
  "お茶。": [word("お", "オ", "接頭詞", "オ"), word("茶", "チャ", "名詞", "チャ"), word("。", "。", "記号")],
  オ: [word("オ", "オ")],
  チャ: [word("チャ", "チャ")],
};
const split = (text: string) => known[text] ?? [];

describe("the words recorded beforehand", () => {
  test("are each entry's first written form, said as its card's listen button says it", () => {
    expect(wordsToRecord([entry(["猫"], ["ねこ"]), entry([], ["タベモノ"])], split)).toEqual([
      { text: "ネコ", sounds: "neko" },
      { text: "タベモノ", sounds: "tabemono" },
    ]);
  });

  test("are each word of an entry the splitter cuts, without punctuation", () => {
    expect(wordsToRecord([entry(["お茶。"], [])], split).map((w) => w.text)).toEqual(["オ", "チャ"]);
  });

  test("are recorded once for each way of saying them", () => {
    expect(wordsToRecord([entry(["猫"], []), entry([], ["ねこ"])], split)).toHaveLength(1);
  });
});
