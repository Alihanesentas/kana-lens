// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { startApp } from "../src/app";
import { compoundFiles, compounds, fileOf, KEPT, type File } from "../src/compounds";
import type { Entry } from "../src/dictionary";
import type { Word } from "../src/words";

const entry = (kanji: string[], kana: string, meaning: string): Entry => ({ kanji, kana: [kana], meanings: [meaning, "something else"] });
const noEntry = entry(["立入禁止", "立ち入り禁止", "立入り禁止"], "たちいりきんし", "no entry; keep out");
const word = (surface: string, pos = "名詞"): Word => ({ surface, base: surface, reading: "", romaji: "", pos });

describe("the files of compounds", () => {
  test("hold the first spellings that are not known otherwise", () => {
    const files = compoundFiles([noEntry, entry(["営業"], "えいぎょう", "business"), entry(["営業時間"], "えいぎょうじかん", "business hours")], (w) => w.startsWith("営業"));
    expect(files[fileOf("立入禁止")]).toEqual({
      立入禁止: ["たちいりきんし", "no entry; keep out"],
      立ち入り禁止: ["たちいりきんし", "no entry; keep out"],
    });
    expect(files.flatMap((file) => Object.keys(file))).toHaveLength(2);
  });
});

function server(files: Record<string, File>) {
  return vi.fn(async (url: string) => ({ ok: url in files, status: 404, json: async () => files[url] }) as unknown as Response);
}
const FILES = { [`/c/${fileOf("立")}.json`]: { 立入禁止: ["たちいりきんし", "no entry; keep out"] } as File };

describe("compounds", () => {
  test("are found once their file is there, which is fetched once", async () => {
    const fetch = server(FILES);
    const known = compounds("/c", fetch as unknown as typeof globalThis.fetch);
    expect(known.find("立入禁止")).toBeUndefined();
    expect(await known.load([word("立入"), word("禁止")])).toBe(true);
    expect(known.find("立入禁止")).toEqual({ kanji: ["立入禁止"], kana: ["たちいりきんし"], meanings: ["no entry; keep out"] });
    expect(known.find("立入禁止")).toBe(known.find("立入禁止"));
    expect(await known.load([word("立入"), word("禁止")])).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("are let go of when many others were needed since, and come back", async () => {
    const char = (i: number) => String.fromCodePoint("立".codePointAt(0)! + i);
    const files: Record<string, File> = { ...FILES };
    for (let i = 1; i <= KEPT; i++) files[`/c/${fileOf(char(i))}.json`] = {};
    const fetch = server(files);
    const known = compounds("/c", fetch as unknown as typeof globalThis.fetch);
    const start = [word("立入"), word("禁止")];
    await known.load(start);
    for (let i = 1; i < KEPT; i++) await known.load([word(char(i)), word("禁止")]);
    expect(known.find("立入禁止")).toBeDefined();
    await known.load(start);
    await known.load([word(char(KEPT)), word("禁止")]);
    // Used again a moment ago, so another one went.
    expect(known.find("立入禁止")).toBeDefined();
    for (let i = 1; i <= KEPT; i++) await known.load([word(char(i)), word("禁止")]);
    expect(known.find("立入禁止")).toBeUndefined();
    expect(await known.load(start)).toBe(true);
    expect(known.find("立入禁止")).toBeDefined();
  });

  test("are not looked for after the last word, nor at a particle", async () => {
    const fetch = server(FILES);
    const known = compounds("/c", fetch as unknown as typeof globalThis.fetch);
    expect(await known.load([word("は", "助詞"), word("立入")])).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  test("are not found under names every object has", async () => {
    const known = compounds("/c", server({ [`/c/${fileOf("constructor")}.json`]: {} }) as unknown as typeof globalThis.fetch);
    await known.load([word("constructor"), word("x")]);
    expect(known.find("constructor")).toBeUndefined();
  });

  test("are told under the sentence when they have come", async () => {
    const root = document.createElement("div");
    const known = compounds("/c", server(FILES) as unknown as typeof globalThis.fetch);
    await startApp(root, async () => ({ split: () => [word("立入"), word("禁止")], lookup: () => [], compounds: known }));
    const input = root.querySelector("textarea")!;
    input.value = "立入禁止";
    input.dispatchEvent(new Event("input"));
    expect(root.querySelector(".expressions")).toBeNull();
    await vi.waitFor(() => expect(root.querySelector(".expressions .meaning")?.textContent).toBe("no entry; keep out"));
    expect(root.querySelectorAll(".expressions")).toHaveLength(1);
  });
});

test("the compounds of a page of many lines are all told", async () => {
  // As many files as there are lines, which is more than are kept.
  const chars = Array.from({ length: KEPT + 20 }, (_, i) => String.fromCodePoint(0x4e00 + i));
  const files = Object.fromEntries(chars.map((c) => [`/c/${fileOf(c)}.json`, { [`${c}禁止`]: ["きんし", "no"] } as File]));
  const root = document.createElement("div");
  const known = compounds("/c", server(files) as unknown as typeof globalThis.fetch);
  await startApp(root, async () => ({ split: (text) => [word(text[0]!), word(text.slice(1))], lookup: () => [], compounds: known }));
  const input = root.querySelector("textarea")!;
  input.value = chars.map((c) => `${c}禁止`).join("\n");
  input.dispatchEvent(new Event("input"));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(root.querySelectorAll(".expressions")).toHaveLength(chars.length);
});
