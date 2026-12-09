import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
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
    expect(split("私は").map((w) => w.spoken)).toEqual(["ワタシ", "ワ"]);
    expect(split("食べた")[0]).toMatchObject({ base: "食べる", conjugation: "一段" });
    expect(split("猫")[0]!.conjugation).toBeUndefined();
  });

  test("keeps は as ha inside an ordinary word", () => {
    expect(romaji("はし")).toEqual(["hashi"]);
  });

  test("keeps unknown text as it is", () => {
    expect(split("xyz")[0]).toMatchObject({ surface: "xyz", base: "xyz", romaji: "xyz" });
  });
});

describe("splitting edge cases", () => {
  test("rejects when the dictionary cannot be loaded", async () => {
    await expect(loadWordSplitter("no/such/folder")).rejects.toThrow();
  });

  test("reads its files through the given reader", async () => {
    const asked: string[] = [];
    const read = async (path: string) => {
      asked.push(path);
      return new Uint8Array(gunzipSync(await readFile(path))).buffer;
    };
    const splitWith = await loadWordSplitter("node_modules/kuromoji/dict", read);
    expect(splitWith("猫が好き").map((w) => w.surface)).toEqual(["猫", "が", "好き"]);
    expect(asked).toContain("node_modules/kuromoji/dict/base.dat.gz");
  }, 30_000);

  test("rejects when the given reader fails", async () => {
    const read = async () => {
      throw new Error("not found");
    };
    await expect(loadWordSplitter("/dict", read)).rejects.toThrow("not found");
  });

  test("does not count blank space or line breaks as words", () => {
    expect(split("  \n　")).toEqual([]);
    expect(split("猫 犬").map((w) => w.surface)).toEqual(["猫", "犬"]);
  });

  test("handles long text", () => {
    expect(split("猫が好き。".repeat(1000))).toHaveLength(4000);
  });

  test.each([
    ["行った", "行く", "itta"],
    ["待って", "待つ", "matte"],
    ["高かった", "高い", "takakatta"],
  ])("keeps %s whole so the doubled consonant is read", (text, base, romaji) => {
    expect(split(text)).toMatchObject([{ surface: text, base, romaji }]);
  });

  test("does not join an exclamation ending in っ with the next word", () => {
    expect(split("あっ猫").map((w) => w.surface)).toEqual(["あっ", "猫"]);
  });
});

describe("okurigana and verb endings", () => {
  const summary = (text: string) => split(text).map((w) => [w.surface, w.base, w.romaji]);
  const notes = (text: string) => split(text).map((w) => (w.notes ?? []).join(", "));

  test("separates the ending from the verb", () => {
    expect(summary("食べた")).toEqual([["食べ", "食べる", "tabe"], ["た", "た", "ta"]]);
    expect(summary("食べない")).toEqual([["食べ", "食べる", "tabe"], ["ない", "ない", "nai"]]);
  });

  test("tells apart verbs that share a kanji", () => {
    expect(summary("上げる")).toEqual([["上げる", "上げる", "ageru"]]);
    expect(summary("上がる")).toEqual([["上がる", "上がる", "agaru"]]);
  });

  test.each([
    ["食べる", ["non-past"]],
    ["高い", ["non-past"]],
    ["食べた", ["", "past"]],
    ["飲んだ", ["", "past"]],
    ["食べない", ["", "negative"]],
    ["食べません", ["", "polite", "negative"]],
    ["食べたい", ["", "want to"]],
    ["食べよう", ["", "volitional"]],
    ["食べられる", ["", "passive or potential"]],
    ["食べさせる", ["", "causative"]],
    ["行った", ["past"]],
    ["待って", ["te-form"]],
    ["猫", [""]],
  ])("explains the grammar of %s", (text, expected) => {
    const found = notes(text);
    expect(found).toHaveLength(expected.length);
    expected.forEach((part, i) => {
      if (part) expect(found[i]).toContain(part);
      else expect(found[i]).toBe("");
    });
  });
});

describe("grammar edge cases", () => {
  const explained = (text: string) => split(text).map((w) => [w.surface, (w.notes ?? []).join(", ")]);
  const lastNote = (text: string) => explained(text).at(-1)![1];

  test.each(["食べたら", "飲んだら", "行ったら", "学生だったら"])("calls %s conditional, not past", (text) => {
    expect(lastNote(text)).toContain("conditional");
    expect(lastNote(text)).not.toContain("past");
  });

  test("calls なら conditional", () => {
    expect(lastNote("猫なら")).toContain("conditional");
  });

  test.each(["食べろ", "行け", "しろ", "来い"])("explains the command %s", (text) => {
    expect(lastNote(text)).toContain("command");
  });

  test("calls ください a request, not a command", () => {
    expect(lastNote("食べてください")).toContain("request");
    expect(lastNote("食べてください")).not.toContain("command");
  });

  test("explains the irregular verbs", () => {
    expect(split("しない").map((w) => [w.base, w.romaji])).toEqual([["する", "shi"], ["ない", "nai"]]);
    expect(lastNote("しない")).toContain("negative");
    expect(split("来た").map((w) => [w.base, w.romaji])).toEqual([["来る", "ki"], ["た", "ta"]]);
    expect(lastNote("来た")).toContain("past");
    expect(split("来ない")[0].romaji).toBe("ko");
  });

  test("explains adjective endings", () => {
    expect(explained("高くなかった")).toEqual([["高く", ""], ["なかった", expect.stringMatching(/negative.*past/)]]);
    expect(explained("静かだった")).toEqual([["静か", ""], ["だった", expect.stringMatching(/is.*past/)]]);
    expect(lastNote("静かな")).toContain("before a noun");
  });

  test.each(["静かで", "ではない"])("explains the linking form of “is” in %s", (text) => {
    expect(explained(text).find(([surface]) => surface === "で")![1]).toContain("linking");
  });

  test.each(["学生で", "バスで行く"])("gives both readings of で in %s", (text) => {
    const note = explained(text)[1][1];
    expect(note).toContain("at, in, by");
    expect(note).toContain("linking");
  });
});
