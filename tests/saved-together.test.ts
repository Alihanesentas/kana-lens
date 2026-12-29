// @vitest-environment happy-dom
// The saved words where the features around them meet: whatever saves a word keeps its sentence, every
// button tells the same, and nothing is lost by a slip.
import { afterEach, describe, expect, test, vi } from "vitest";
import { startApp, type Engine, type Store } from "../src/app";
import type { Entry } from "../src/dictionary";
import { backup, type SavedWord } from "../src/saved";
import type { Word } from "../src/words";

const w = (surface: string, base = surface, pos = "名詞", detail = "一般"): Word => ({ surface, base, reading: surface, romaji: surface, pos, detail });
const entry = (written: string, meaning: string): Entry[] => [{ kanji: [written], kana: ["かな"], meanings: [meaning] }];
const TEXT = "営業時間に駐輪場で待った。";
const WORDS = [w("営業"), w("時間"), w("に", "に", "助詞"), w("駐輪場"), w("で", "で", "助詞"), w("待っ", "待つ", "動詞", "自立"), w("た", "た", "助動詞")];

const apps: HTMLElement[] = [];
afterEach(() => {
  apps.splice(0).forEach((app) => app.remove());
  document.querySelectorAll(".toast").forEach((toast) => toast.remove());
  vi.restoreAllMocks();
});

async function open({ data = new Map<string, string>(), more = {} as Partial<Engine>, store = undefined as Store | undefined, saveFile = vi.fn(async () => {}) } = {}) {
  const known = new Map(Object.entries({ 営業: entry("営業", "business"), 時間: entry("時間", "time"), 営業時間: entry("営業時間", "opening hours"), 待つ: entry("待つ", "to wait") }));
  let answer = (_: boolean) => {};
  const engine: Engine = { split: (text) => (text ? WORDS : []), lookup: (word) => known.get(word.base) ?? [], rest: () => new Promise((resolve) => (answer = resolve)), ...more };
  const kept: Store = store ?? { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  const root = document.createElement("div");
  document.body.append(root);
  apps.push(root);
  await startApp(root, async () => engine, { store: kept, saveFile });
  const input = root.querySelector("textarea")!;
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  type(TEXT);
  const arrive = async () => {
    known.set("駐輪場", entry("駐輪場", "bicycle parking"));
    answer(true);
    await vi.waitFor(() => expect(root.textContent).toContain("bicycle parking"));
  };
  const button = (label: string) => [...root.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === label || b.textContent === label)!;
  const saved = (): SavedWord[] => JSON.parse(data.get("saved") ?? "[]");
  const restore = async (file: string) => {
    const picker = root.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(picker, "files", { value: [new File([file], "b.json")], configurable: true });
    picker.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(document.querySelector(".toast")).not.toBeNull());
  };
  return { root, type, arrive, button, saved, restore, data };
}

describe("a word takes its sentence along", () => {
  test("when its meaning came later", async () => {
    const app = await open();
    await app.arrive();
    app.button("Save 駐輪場").click();
    expect(app.saved()).toMatchObject([{ surface: "駐輪場", meaning: "bicycle parking", sentence: TEXT }]);
  });

  test("when it is several words", async () => {
    const app = await open();
    app.button("Save 営業時間").click();
    expect(app.saved()).toMatchObject([{ surface: "営業時間", sentence: TEXT }]);
  });

  test("when all are saved at once, whatever form they stand in", async () => {
    const app = await open();
    app.button("Save 3 words").click();
    expect(app.saved().map((s) => [s.surface, s.sentence])).toEqual([["営業", TEXT], ["時間", TEXT], ["待つ", TEXT]]);
  });
});

test("words whose meaning came later are among those saved at once", async () => {
  const app = await open();
  await app.arrive();
  app.button("Save 4 words").click();
  expect(app.saved().map((s) => s.surface)).toContain("駐輪場");
});

describe("every save button", () => {
  test("shows what the list of saved words says", async () => {
    const app = await open();
    app.button("Save 営業").click();
    app.button("Save 営業時間").click();
    app.button("Remove 営業").click();
    app.button("Remove 営業時間").click();
    expect(app.button("Save 営業").getAttribute("aria-pressed")).toBe("false");
    expect(app.button("Save 営業時間").getAttribute("aria-pressed")).toBe("false");
  });
});

describe("a word taken off the list", () => {
  const old: SavedWord[] = [
    { surface: "雨", reading: "アメ", romaji: "ame", meaning: "rain" },
    { surface: "営業", reading: "エイギョウ", romaji: "eigyou", meaning: "business", box: 4, due: 5, sentence: "営業中です。" },
    { surface: "雪", reading: "ユキ", romaji: "yuki", meaning: "snow" },
  ];
  const undo = () => [...document.querySelectorAll<HTMLButtonElement>(".toast button")].find((b) => b.textContent === "Undo")!;

  test("can be put back with all that was learned of it", async () => {
    const app = await open({ data: new Map([["saved", JSON.stringify(old)]]) });
    app.button("Remove 営業").click();
    expect(app.saved()).toHaveLength(2);
    undo().click();
    expect(app.saved()).toEqual(old);
  });

  test("can be put back as well when its card took it off", async () => {
    const app = await open({ data: new Map([["saved", JSON.stringify(old)]]) });
    app.button("Save 営業").click();
    expect(document.querySelector(".toast")!.textContent).toContain("営業 removed");
    undo().click();
    expect(app.saved()).toEqual(old);
    expect(app.button("Save 営業").getAttribute("aria-pressed")).toBe("true");
  });
});

test("a word saved in another tab is not lost by saving one here", async () => {
  const app = await open();
  const other: SavedWord = { surface: "雨", reading: "アメ", romaji: "ame", meaning: "rain" };
  app.data.set("saved", JSON.stringify([other]));
  window.dispatchEvent(Object.assign(new Event("storage"), { key: "saved" }));
  app.button("Save 営業").click();
  expect(app.saved().map((s) => s.surface)).toEqual(["営業", "雨"]);
});

test("the reader is told when the device does not keep what is saved", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const app = await open({ store: { getItem: () => null, setItem: () => { throw new Error("full"); } } });
  app.button("Save 営業").click();
  expect(document.querySelector(".toast")!.textContent).toContain("until the page closes");
});

describe("known kanji", () => {
  const kanji = Object.assign((char: string) => ({ char, on: [], kun: [], meanings: ["x"], strokes: 4, grade: 1 }), {});

  test("brought by a backup are left without readings at once", async () => {
    const app = await open({ more: { kanji } });
    const only = () => app.button("New only");
    expect(only().hidden).toBe(true);
    await app.restore(backup([], { kanji: "時間" }));
    expect(only().hidden).toBe(false);
  });

  test("are marked on every card that shows them", async () => {
    const app = await open({ more: { kanji, split: (text) => (text ? [w("時間"), w("時")] : []) } });
    app.root.querySelectorAll<HTMLElement>("article").forEach((card) => card.click());
    const [first, second] = [...app.root.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.getAttribute("aria-label") === "I know 時");
    first!.click();
    expect(second!.getAttribute("aria-pressed")).toBe("true");
  });
});
