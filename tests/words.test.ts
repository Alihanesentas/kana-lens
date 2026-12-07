import { beforeAll, describe, expect, test } from "vitest";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const romaji = (text: string) => split(text).map((w) => w.romaji);

describe("splitting into words", () => {
  test("returns nothing for empty text", () => {
    expect(split("")).toEqual([]);
  });

  test("splits a sentence and reads the kanji", () => {
    expect(split("猫が好き").map((w) => [w.surface, w.reading])).toEqual([
      ["猫", "ネコ"],
      ["が", "ガ"],
      ["好き", "スキ"],
    ]);
  });

  test("gives the dictionary form of a conjugated verb", () => {
    expect(split("食べました")[0]).toMatchObject({ surface: "食べ", base: "食べる" });
  });

  test("reads the particles は and へ as wa and e", () => {
    expect(romaji("私は東京へ")).toEqual(["watashi", "wa", "toukyou", "e"]);
  });

  test("reads こんにちは with wa", () => {
    expect(romaji("こんにちは")).toEqual(["konnichiwa"]);
  });

  test("keeps は as ha inside an ordinary word", () => {
    expect(romaji("はし")).toEqual(["hashi"]);
  });

  test("keeps unknown text as it is", () => {
    expect(split("xyz")[0]).toMatchObject({ surface: "xyz", base: "xyz", romaji: "xyz" });
  });
});
