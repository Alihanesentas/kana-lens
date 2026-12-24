import { describe, expect, test, vi } from "vitest";
import { createDictionary, type Entry } from "../src/dictionary";
import { fileOf, FILES, intoFiles, restLoader } from "../src/rest-words";
import type { Word } from "../src/words";

const entry = (kanji: string, kana: string, meaning: string): Entry => ({ kanji: kanji ? [kanji] : [], kana: [kana], meanings: [meaning] });
const word = (base: string, over: Partial<Word> = {}): Word => ({ surface: base, base, reading: "", romaji: "", pos: "名詞", ...over });
const cat = entry("猫", "ねこ", "cat");
const save = entry("貯める", "ためる", "to save (money)");
const after = entry("その後", "そのご", "after that");

describe("the files of the rest of the dictionary", () => {
  test("hold each entry where its wanted spellings are looked for", () => {
    const files = intoFiles([save, after], (written) => written !== "ためる");
    expect(files).toHaveLength(FILES);
    expect(files[fileOf("貯める")]).toEqual([save]);
    expect(files[fileOf("その後")]).toEqual([after]);
    expect(files.flat()).toHaveLength(2);
  });
});

describe("a word without a meaning", () => {
  function setup(files: Record<string, Entry[]>) {
    const lookup = createDictionary([cat]);
    const fetch = vi.fn(async (url: string) => {
      const found = files[url];
      return { ok: Boolean(found), status: 404, json: async () => found } as unknown as Response;
    });
    return { lookup, fetch, rest: restLoader("/words", lookup, lookup.add, fetch as unknown as typeof globalThis.fetch) };
  }

  test("gets one from the file it is in", async () => {
    const { lookup, fetch, rest } = setup({ [`/words/${fileOf("貯める")}.json`]: [save] });
    const verb = word("貯める", { surface: "貯め", pos: "動詞" });
    expect(lookup(verb)).toEqual([]);
    expect(await rest([word("猫"), verb])).toBe(true);
    expect(lookup(verb)).toEqual([save]);
    expect(await rest([verb])).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("is not asked for when it is a name, an ending or a mark", async () => {
    const { fetch, rest } = setup({});
    expect(await rest([word("猫"), word("田中", { detail: "固有名詞" }), word("ます", { pos: "助動詞" }), word("。", { pos: "記号" })])).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  test("stays without one when there is none, and a file that failed is tried again", async () => {
    const files: Record<string, Entry[]> = {};
    const { rest } = setup(files);
    expect(await rest([word("貯める")])).toBe(false);
    files[`/words/${fileOf("貯める")}.json`] = [save];
    expect(await rest([word("貯める")])).toBe(true);
  });

  test("leaves the words that had a meaning as they were", async () => {
    const other = entry("寝子", "ねこ", "sleepy child");
    const { lookup, rest } = setup({ [`/words/${fileOf("寝子")}.json`]: [other], [`/words/${fileOf("ねこ")}.json`]: [other] });
    await rest([word("寝子"), word("ねずみ")]);
    expect(lookup(word("ねこ"))).toEqual([cat]);
    expect(lookup(word("寝子"))).toEqual([other]);
  });
});
