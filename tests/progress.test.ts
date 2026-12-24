// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { startApp, type Engine } from "../src/app";
import { learnedSoFar, takeUp } from "../src/progress";
import type { Store } from "../src/saved";

const storeOf = (entries: Record<string, string> = {}) => {
  const data = new Map(Object.entries(entries));
  const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  return { store, data };
};

describe("what was learned, for a backup", () => {
  test("is the known kanji and how well each kana is known", () => {
    const { store } = storeOf({ "known-kanji": "日本", "kana-hiragana": '{"あ":2,"い":0}' });
    expect(learnedSoFar(store)).toEqual({ kanji: "日本", hiragana: { あ: 2, い: 0 } });
    expect(learnedSoFar(storeOf().store)).toBeUndefined();
    expect(learnedSoFar(storeOf({ "kana-hiragana": "{broken" }).store)).toBeUndefined();
  });

  test("is put together with what is known here, and nothing is forgotten", () => {
    const { store, data } = storeOf({ "known-kanji": "日月", "kana-hiragana": '{"あ":1,"う":2}' });
    expect(takeUp(store, { kanji: "日本", hiragana: { あ: 2, う: 0, い: 1 }, katakana: { か: 2 } })).toBe(true);
    expect([...data.get("known-kanji")!].sort()).toEqual([..."日月本"].sort());
    expect(JSON.parse(data.get("kana-hiragana")!)).toEqual({ あ: 2, う: 2, い: 1 });
    expect(JSON.parse(data.get("kana-katakana")!)).toEqual({ か: 2 });
  });

  test("is left out when the file holds something else or nothing new", () => {
    const { store, data } = storeOf({ "known-kanji": "日" });
    for (const odd of [undefined, null, 3, "日", { kanji: 5 }, { hiragana: [1] }, { hiragana: { あ: "x" } }, { kanji: "日" }, { kanji: "<b>" }]) {
      expect(takeUp(store, odd)).toBe(false);
    }
    expect([...data]).toEqual([["known-kanji", "日"]]);
  });
});

describe("backing up on the page", () => {
  const kanji = Object.assign(() => undefined, { all: [{ char: "日", on: [], kun: [], meanings: ["day"], strokes: 4, grade: 1 }, { char: "本", on: [], kun: [], meanings: ["book"], strokes: 5, grade: 1 }] });
  const engine = { split: () => [], lookup: () => [], kanji } as unknown as Engine;
  const start = async (entries: Record<string, string>) => {
    const { store, data } = storeOf(entries);
    const files: string[] = [];
    const root = document.createElement("div");
    document.body.append(root);
    await startApp(root, async () => engine, { store, saveFile: async (_, text) => void files.push(text) });
    const press = (name: string) => [...root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name)?.click();
    const pick = async (text: string) => {
      const input = root.querySelector<HTMLInputElement>(".saved input[type=file]")!;
      Object.defineProperty(input, "files", { value: [new File([text], "backup.json")], configurable: true });
      document.querySelector(".toast")?.remove();
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() => expect(document.querySelector(".toast")).not.toBeNull());
      return document.querySelector(".toast")!.textContent;
    };
    return { root, data, files, press, pick };
  };
  const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };

  afterEach(() => document.body.replaceChildren());

  test("writes it beside the words, also when no word is saved", async () => {
    const app = await start({ "known-kanji": "日" });
    app.press("Back up");
    expect(JSON.parse(app.files[0]!)).toEqual({ kanaLens: 1, saved: [], learned: { kanji: "日" } });
  });

  test("offers no backup of nothing", async () => {
    const app = await start({});
    app.press("Back up");
    expect(app.files).toEqual([]);
  });

  test("restores it and says so, and an open chart does not write the old marks back", async () => {
    const app = await start({});
    const chart = app.root.querySelector<HTMLDetailsElement>("details.kanji-chart")!;
    chart.open = true;
    chart.dispatchEvent(new Event("toggle"));
    expect(chart.querySelector(".chart")).not.toBeNull();
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [dog], learned: { kanji: "日" } }))).toBe("1 word restored, and what you had learned.");
    expect(app.data.get("known-kanji")).toBe("日");
    expect(chart.querySelector(".chart")).toBeNull();
    expect(chart.open).toBe(false);
    chart.open = true;
    chart.dispatchEvent(new Event("toggle"));
    expect(chart.querySelector(".count")!.textContent).toBe("1 of 2 known");
  });

  test("restores a file from before, and says when it brings nothing", async () => {
    const app = await start({});
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [dog] }))).toBe("1 word restored.");
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [dog] }))).toBe("Every word in the backup is already here.");
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [], learned: { kanji: "本" } }))).toBe("What you had learned is restored.");
  });
});
