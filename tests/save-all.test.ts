// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import { startApp, type Engine, type Store } from "../src/app";
import type { Entry } from "../src/dictionary";
import { wordsToSave } from "../src/save-all";
import type { Word } from "../src/words";

const w = (surface: string, reading: string, pos: string, more: Partial<Word> = {}): Word => ({ surface, base: surface, reading, romaji: `r-${surface}`, pos, detail: "一般", ...more });
const WORDS = [
  w("私", "ワタシ", "名詞", { detail: "代名詞" }),
  w("は", "ハ", "助詞", { detail: "係助詞" }),
  w("日本語", "ニホンゴ", "名詞"),
  w("を", "ヲ", "助詞", { detail: "格助詞" }),
  w("習っ", "ナラッ", "動詞", { base: "習う", detail: "自立", conjugation: "五段・ワ行促音便" }),
  w("て", "テ", "助詞", { detail: "接続助詞" }),
  w("い", "イ", "動詞", { base: "いる", detail: "非自立", conjugation: "一段" }),
  w("ます", "マス", "助動詞"),
];
const DICTIONARY: Record<string, Entry[]> = {
  私: [{ kanji: ["私"], kana: ["わたし"], meanings: ["I; me"] }],
  日本語: [{ kanji: ["日本語"], kana: ["にほんご"], meanings: ["Japanese (language)"] }],
  習う: [{ kanji: ["習う"], kana: ["ならう"], meanings: ["to learn"] }],
  いる: [{ kanji: [], kana: ["いる"], meanings: ["to be"] }],
};
const lookup = (word: Word) => DICTIONARY[word.base] ?? [];

describe("the words of a text worth saving", () => {
  test("are those with a meaning of their own, verbs in their dictionary form", () => {
    expect(wordsToSave(WORDS, lookup)).toEqual([
      { surface: "私", reading: "ワタシ", romaji: "r-私", meaning: "I; me" },
      { surface: "日本語", reading: "ニホンゴ", romaji: "r-日本語", meaning: "Japanese (language)" },
      { surface: "習う", reading: "ナラウ", romaji: "narau", meaning: "to learn" },
    ]);
  });

  test("come once each, and not without a meaning or for a number", () => {
    const words = [w("猫", "ネコ", "名詞"), w("私", "ワタシ", "名詞"), w("私", "ワタシ", "名詞"), w("三", "サン", "名詞", { detail: "数" })];
    expect(wordsToSave(words, (word) => (word.base === "三" ? DICTIONARY["私"]! : lookup(word))).map((s) => s.surface)).toEqual(["私"]);
  });

  test("take the reading that goes with the form in the text", () => {
    const entries = [
      { kanji: ["開く"], kana: ["ひらく"], meanings: ["to open (ひらく)"] },
      { kanji: ["開く"], kana: ["あく"], meanings: ["to open (あく)"] },
    ];
    const [open] = wordsToSave([w("開い", "アイ", "動詞", { base: "開く", detail: "自立" })], () => entries);
    expect(open).toEqual({ surface: "開く", reading: "アク", romaji: "aku", meaning: "to open (あく)" });
  });
});

describe("saving them all at once", () => {
  const engine: Engine = { split: (text) => (text ? WORDS : []), lookup };
  async function open(saved: unknown[] = []) {
    const data = new Map([["saved", JSON.stringify(saved)]]);
    const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    const root = document.createElement("div");
    await startApp(root, async () => engine, { store });
    const input = root.querySelector("textarea")!;
    input.value = "私は日本語を習っています";
    input.dispatchEvent(new Event("input"));
    return { root, button: () => root.querySelector<HTMLButtonElement>("button.save-all"), kept: () => JSON.parse(data.get("saved")!) as { surface: string; box?: number }[] };
  }

  test("adds them in the order of the text, before the older ones, and marks their cards", async () => {
    const app = await open([{ surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" }]);
    expect(app.button()!.textContent).toBe("Save 3 words");
    app.button()!.click();
    expect(app.kept().map((s) => s.surface)).toEqual(["私", "日本語", "習う", "犬"]);
    expect(app.button()!.textContent).toBe("3 words saved");
    expect(app.button()!.disabled).toBe(true);
    expect(app.root.querySelector(".saved summary")!.textContent).toBe("Saved words (4)");
    const marks = [...app.root.querySelectorAll("article button.save")].map((b) => b.getAttribute("aria-pressed"));
    expect(marks.slice(0, 3)).toEqual(["true", "false", "true"]);
  });

  test("leaves the ones saved before, and their progress, alone", async () => {
    const app = await open([{ surface: "私", reading: "ワタシ", romaji: "watashi", meaning: "I", box: 3 }]);
    expect(app.button()!.textContent).toBe("Save 2 words");
    app.button()!.click();
    expect(app.kept().map((s) => [s.surface, s.box])).toEqual([["日本語", undefined], ["習う", undefined], ["私", 3]]);
  });

  test("is not offered when every word is saved, for a single word, or without a store", async () => {
    const all = await open(wordsToSave(WORDS, lookup));
    expect(all.button()).toBeNull();
    const root = document.createElement("div");
    await startApp(root, async () => engine);
    const input = root.querySelector("textarea")!;
    input.value = "私";
    input.dispatchEvent(new Event("input"));
    expect(root.querySelector(".save-all")).toBeNull();
  });
});
