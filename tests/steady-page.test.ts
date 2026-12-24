// @vitest-environment happy-dom
// The page stays as the reader left it: what is typed changes only its own line, and pressing a button
// does not send the keyboard back to the top.
import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { startApp, type Store } from "../src/app";
import { compounds } from "../src/compounds";
import { createDictionary } from "../src/dictionary";
import { restLoader } from "../src/rest-words";
import type { SavedWord } from "../src/saved";
import type { Translate } from "../src/translator";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});

let root: HTMLElement;
beforeEach(() => document.body.append((root = document.createElement("div"))));
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

async function open({ saved = [] as SavedWord[], translate = undefined as Translate | undefined } = {}) {
  const data = new Map([["saved", JSON.stringify(saved)]]);
  const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  const lookup = createDictionary([{ kanji: ["猫"], kana: ["ねこ"], meanings: ["cat"] }]);
  await startApp(root, async () => ({ split, lookup }), { store, translate });
  const input = root.querySelector("textarea")!;
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  const button = (label: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === label || b.getAttribute("aria-label") === label)!;
  const press = (label: string) => {
    button(label).focus();
    button(label).click();
  };
  return { type, button, press, passages: () => [...root.querySelectorAll<HTMLElement>(".passage")] };
}
const word = (surface: string): SavedWord => ({ surface, reading: "ア", romaji: "a", meaning: "m" });

describe("typing on", () => {
  test("leaves the lines that did not change as they are", async () => {
    const app = await open();
    app.type("猫が好き\n犬も");
    const [first, second] = app.passages();
    first!.querySelector<HTMLElement>("article")!.click();
    app.type("猫が好き\n犬も好き");
    expect(app.passages()[0]).toBe(first);
    expect(app.passages()[1]).not.toBe(second);
    expect(first!.querySelector(".more")).not.toBeNull();
    app.type("猫が好き");
    expect(app.passages()).toHaveLength(1);
    expect(app.passages()[0]!.querySelector(".number")).toBeNull();
  });

  test("does not take a line that stays out of the page, which would scroll its cards back", async () => {
    const app = await open();
    app.type("猫が好き\n犬も");
    const seen: Node[] = [];
    new MutationObserver((changes) => changes.forEach((c) => seen.push(...c.removedNodes))).observe(root.querySelector(".passages")!, { childList: true });
    const first = app.passages()[0]!;
    app.type("猫が好き\n犬も好き\n鳥");
    await Promise.resolve();
    expect(seen).not.toContain(first);
    expect(app.passages()).toHaveLength(3);
  });

  test("asks again for a translation that failed", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const translate = vi.fn<(text: string) => Promise<string>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("I like cats");
    const app = await open({ translate });
    app.type("猫が好き\n犬");
    await vi.advanceTimersByTimeAsync(700);
    expect(app.passages()[0]!.textContent).toContain("Translation not available.");
    app.type("猫が好き\n犬も");
    await vi.advanceTimersByTimeAsync(700);
    expect(app.passages()[0]!.textContent).toContain("I like cats");
  });

  test("waits for a pause in a long text, whose cards take a slow phone a while", async () => {
    vi.useFakeTimers();
    const app = await open();
    const long = "猫が好きです。".repeat(60);
    app.type(long);
    await vi.advanceTimersByTimeAsync(400);
    expect(app.passages()).toHaveLength(1);
    const before = app.passages()[0];
    app.type(long + "犬");
    expect(app.passages()[0]).toBe(before);
    app.type(long + "犬も");
    await vi.advanceTimersByTimeAsync(400);
    expect(app.passages()[0]!.querySelector(".original")!.textContent).toMatch(/犬いぬも$/);
    app.type("猫");
    await vi.advanceTimersByTimeAsync(400);
    expect(app.passages()[0]!.querySelectorAll("article")).toHaveLength(1);
  });
});

describe("the keyboard stays where it was", () => {
  const inside = (selector: string) => expect(root.querySelector(selector)!.contains(document.activeElement)).toBe(true);

  test("while particles are put back", async () => {
    const app = await open();
    app.type("猫が水を飲む");
    app.press("Particles");
    app.press("が");
    inside(".practice");
    const wrong = [...root.querySelectorAll<HTMLButtonElement>(".practice .choices button")].find((b) => b.textContent !== "を")!;
    app.press(wrong.textContent!);
    inside(".practice");
    app.press("を");
    inside(".practice");
  });

  test("while phrases are put in order", async () => {
    const app = await open();
    app.type("私は図書館で本を読みます");
    app.press("Word order");
    for (const phrase of ["私は", "図書館で", "本を", "読みます"]) {
      app.press(phrase);
      inside(".practice");
    }
    app.press("Again");
    inside(".practice");
  });

  test("when a word is taken off the list", async () => {
    const app = await open({ saved: ["雨", "雪", "風"].map(word) });
    app.press("Remove 雪");
    expect(document.activeElement).toBe(app.button("Remove 風"));
    app.press("Remove 風");
    expect(document.activeElement).toBe(app.button("Remove 雨"));
    app.press("Remove 雨");
    expect(document.activeElement).toBe(root.querySelector(".saved summary"));
  });

  test("when a word is saved from a card while a review is open", async () => {
    const app = await open({ saved: [word("雨")] });
    app.type("猫");
    app.press("Review");
    inside(".review");
    app.press("Save 猫");
    expect(document.activeElement).toBe(app.button("Save 猫"));
  });
});

test("a word hidden by looking for another comes back once the list is short", async () => {
  const app = await open({ saved: [..."雨雪風山川空海花鳥"].map(word) });
  const find = root.querySelector<HTMLInputElement>(".saved .find input")!;
  find.value = "雨";
  find.dispatchEvent(new Event("input"));
  app.press("Remove 雨");
  expect(root.querySelectorAll(".saved li:not([hidden])")).toHaveLength(8);
});

test("a word removed can be taken back for longer than a message is shown", async () => {
  vi.useFakeTimers();
  const app = await open({ saved: [word("雨")] });
  app.press("Remove 雨");
  await vi.advanceTimersByTimeAsync(6000);
  expect(document.querySelector(".toast")).not.toBeNull();
  await vi.advanceTimersByTimeAsync(6000);
  expect(document.querySelector(".toast")).toBeNull();
});

test("the list of saved words keeps the rows it has", async () => {
  const app = await open({ saved: ["雨", "雪"].map(word) });
  const rows = () => [...root.querySelectorAll(".saved li")];
  const before = rows();
  app.type("猫");
  app.press("Save 猫");
  expect(rows()).toHaveLength(3);
  expect(rows().slice(1)).toEqual(before);
  expect(rows()[1]).toBe(before[0]);
});

test("the answer of a review tells the reading though furigana is hidden", () => {
  const style = document.createElement("style");
  style.textContent = readFileSync("src/style.css", "utf8");
  document.head.append(style);
  root.id = "app";
  root.className = "no-furigana only-new";
  root.innerHTML = '<details class="saved" open><div class="review"><p class="front"><ruby class="known">雨<rt>あめ</rt></ruby></p></div></details><p class="original"><ruby class="known">雨<rt>あめ</rt></ruby></p>';
  const seen = (at: string) => getComputedStyle(root.querySelector(`${at} rt`)!).visibility;
  expect(seen(".original")).toBe("hidden");
  expect(seen(".review")).toBe("visible");
  style.remove();
});

test("meanings that could not be fetched come once the connection is back", async () => {
  let online = false;
  const get = (async (url: string) => {
    if (!online) throw new TypeError("Failed to fetch");
    const word = { kanji: ["冷奴"], kana: ["ひややっこ"], meanings: ["cold tofu"] };
    return { ok: true, json: async () => (url.startsWith("/words") ? [word] : { 食べ放題: ["たべほうだい", "all you can eat"] }) };
  }) as never;
  const lookup = createDictionary([{ kanji: ["猫"], kana: ["ねこ"], meanings: ["cat"] }]);
  await startApp(root, async () => ({ split, lookup, rest: restLoader("/words", lookup, lookup.add, get), compounds: compounds("/compounds", get) }));
  const input = root.querySelector("textarea")!;
  input.value = "冷奴が食べ放題";
  input.dispatchEvent(new Event("input"));
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(root.textContent).not.toContain("cold tofu");
  online = true;
  window.dispatchEvent(new Event("online"));
  await vi.waitFor(() => expect(root.textContent).toContain("cold tofu"));
  expect(root.querySelector(".expressions")!.textContent).toContain("all you can eat");
});
