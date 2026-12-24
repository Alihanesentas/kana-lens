// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { startApp, type Engine, type Store } from "../src/app";

const engine: Engine = { split: () => [], lookup: () => [] };
const cat = { surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" };
const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };

async function review(saved: unknown[] = [cat, dog], speak?: (text: string) => void) {
  const data = new Map([["saved", JSON.stringify(saved)]]);
  const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  const root = document.createElement("div");
  await startApp(root, async () => engine, { store, speak });
  const button = (name: string) => [...root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name);
  const press = (name: string) => button(name)!.click();
  const front = () => root.querySelector(".review .front")!;
  press("Review");
  return { root, button, press, front, view: () => root.querySelector(".review")!.textContent! };
}

describe("ways to review", () => {
  test("start with the word, as before", async () => {
    const app = await review();
    expect(app.front().textContent).toBe("猫");
    expect(app.button("Word")!.getAttribute("aria-pressed")).toBe("true");
    expect(app.button("Meaning")!.getAttribute("aria-pressed")).toBe("false");
  });

  test("can ask for the word by its meaning", async () => {
    const app = await review();
    app.press("Meaning");
    expect(app.front().textContent).toBe("cat");
    expect(app.view()).not.toContain("猫");
    expect(app.view()).not.toContain("neko");
    app.press("Show answer");
    expect(app.front().textContent).toContain("猫");
    expect(app.view()).toContain("neko");
    app.press("Got it");
    expect(app.front().textContent).toBe("dog");
  });

  test("can ask by sound, played once when the word comes up and again when pressed", async () => {
    const speak = vi.fn();
    const app = await review([cat, dog], speak);
    app.press("Sound");
    expect(speak.mock.calls).toEqual([["ネコ"]]);
    expect(app.view()).not.toContain("猫");
    expect(app.view()).not.toContain("cat");
    app.root.querySelector<HTMLButtonElement>(".review .front button")!.click();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(app.root.querySelector(".review .front button")!.getAttribute("aria-label")).toBe("Listen again");
    app.press("Show answer");
    expect(speak).toHaveBeenCalledTimes(2);
    app.press("Again");
    expect(speak.mock.calls.at(-1)).toEqual(["イヌ"]);
    app.press("Close");
    app.press("Review");
    expect(speak).toHaveBeenCalledTimes(4);
  });

  test("offer sound only when there is a voice", async () => {
    expect((await review()).button("Sound")).toBeUndefined();
  });

  test("can ask for the word missing from the sentence it was met in", async () => {
    const met = { ...cat, sentence: "猫が好きだ。猫は寝る。" };
    const app = await review([met, dog]);
    app.press("Sentence");
    expect(app.front().querySelector(".gapped")!.textContent).toBe("＿＿が好きだ。＿＿は寝る。");
    expect(app.front().querySelector(".hint")!.textContent).toBe("cat");
    expect(app.view()).not.toContain("猫");
    app.press("Show answer");
    expect(app.view()).toContain("猫が好きだ");
    app.press("Got it");
    // The dog was saved without a sentence.
    expect(app.front().textContent).toBe("dog");
  });

  test("offer the sentence only when a word has one", async () => {
    expect((await review()).button("Sentence")).toBeUndefined();
  });

  test("are remembered for the next review", async () => {
    const app = await review();
    app.press("Meaning");
    app.press("Close");
    app.press("Review");
    expect(app.front().textContent).toBe("cat");
  });

  test("show the word itself when it was saved without a meaning", async () => {
    const app = await review([{ ...cat, meaning: "" }]);
    app.press("Meaning");
    expect(app.front().textContent).toBe("猫");
  });

  test("are out of the way while the answer is shown", async () => {
    const app = await review();
    app.press("Show answer");
    expect(app.button("Meaning")).toBeUndefined();
  });
});
