// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { kanaChart, KANA_ROWS } from "../src/kana-chart";
import { kanaProgress, kanaQuiz } from "../src/kana-quiz";
import { toRomaji } from "../src/romaji";
import type { Store } from "../src/saved";

function memory(start: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...start };
  return { data, getItem: (key) => data[key] ?? null, setItem: (key, value) => void (data[key] = value) };
}

const ALL = KANA_ROWS.flat().filter(Boolean);

describe("what is asked", () => {
  test("starts with the first two rows and adds a row once those are learned", () => {
    const progress = kanaProgress(memory());
    expect(progress.asked().join("")).toBe("あいうえおかきくけこ");
    for (const kana of [..."あいうえおかきくけ"]) progress.answer(kana, true);
    expect(progress.asked()).toHaveLength(10);
    progress.answer("こ", true);
    expect(progress.asked().join("")).toBe("あいうえおかきくけこさしすせそ");
  });

  test("takes a kana known the first time as learned, and one missed only after twice in a row", () => {
    const progress = kanaProgress(memory());
    progress.answer("あ", true);
    expect(progress.learned()).toBe(1);
    progress.answer("い", false);
    progress.answer("い", true);
    expect(progress.learned()).toBe(1);
    progress.answer("い", true);
    expect(progress.learned()).toBe(2);
    progress.answer("あ", false);
    expect(progress.learned()).toBe(1);
  });

  test("is kept on the device, and a broken or full store does no harm", () => {
    const store = memory();
    kanaProgress(store).answer("あ", true);
    expect(kanaProgress(store).learned()).toBe(1);
    expect(kanaProgress(memory({ "kana-hiragana": "{" })).learned()).toBe(0);
    expect(kanaProgress(memory({ "kana-hiragana": '{"あ":"x","猫":2}' })).learned()).toBe(0);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const full = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    const progress = kanaProgress(full);
    progress.answer("あ", true);
    expect(progress.learned()).toBe(1);
  });

  test("is kept apart for hiragana and katakana", () => {
    const store = memory();
    kanaProgress(store).answer("あ", true);
    expect(kanaProgress(store, true).learned()).toBe(0);
  });

  test("puts the kana not yet learned first and never the same one twice in a row", () => {
    const progress = kanaProgress(memory());
    for (const kana of [..."あいうえおかきくけ"]) progress.answer(kana, true);
    expect(progress.next(undefined, () => 0)).toBe("こ");
    expect(progress.next("こ", () => 0)).not.toBe("こ");
  });

  test("goes on with all of them once every kana is learned", () => {
    const progress = kanaProgress(memory({ "kana-hiragana": JSON.stringify(Object.fromEntries(ALL.map((k) => [k, 2]))) }));
    expect(progress.learned()).toBe(71);
    expect(ALL).toContain(progress.next("あ", Math.random));
  });
});

describe("the kana quiz", () => {
  const open = (options: Parameters<typeof kanaQuiz>[0] = {}) => {
    const node = kanaQuiz(options);
    document.body.append(node);
    const asked = () => node.querySelector(".front")!.textContent!;
    const choices = () => [...node.querySelectorAll<HTMLButtonElement>(".choices button")];
    const choose = (right: boolean) => choices().find((b) => (b.textContent === toRomaji(asked())) === right)!.click();
    return { node, asked, choices, choose, status: () => node.querySelector("[role=status]")!.textContent };
  };

  test("shows a kana with four different sounds, one of them right", () => {
    for (let i = 0; i < 50; i++) {
      const quiz = open();
      const sounds = quiz.choices().map((b) => b.textContent);
      expect(new Set(sounds).size).toBe(4);
      expect(sounds).toContain(toRomaji(quiz.asked()));
    }
  });

  test("offers the sounds of kana that look alike", () => {
    const store = memory({ "kana-katakana": JSON.stringify(Object.fromEntries(ALL.filter((k) => k !== "し").map((k) => [k, 2]))) });
    const quiz = open({ store, katakana: true, random: () => 0 });
    expect(quiz.asked()).toBe("シ");
    expect(quiz.choices().map((b) => b.textContent)).toContain("tsu");
  });

  test("goes on to another kana when the answer is right", () => {
    const quiz = open({ store: memory() });
    const first = quiz.asked();
    quiz.choose(true);
    expect(quiz.asked()).not.toBe(first);
    expect(quiz.node.querySelector(".count")!.textContent).toBe("1 of 71 learned");
  });

  test("shows the right answer after a miss and waits", () => {
    const quiz = open({ random: () => 0 });
    const kana = quiz.asked();
    const wrong = quiz.choices().find((b) => b.textContent !== toRomaji(kana))!;
    wrong.click();
    expect(quiz.asked()).toBe(kana);
    expect(quiz.status()).toBe(`${kana} is ${toRomaji(kana)}.`);
    expect(wrong.classList.contains("wrong")).toBe(true);
    expect(quiz.choices().every((b) => b.disabled)).toBe(true);
    expect(quiz.choices().find((b) => b.classList.contains("right"))!.textContent).toBe(toRomaji(kana));
    [...quiz.node.querySelectorAll("button")].find((b) => b.textContent === "Next")!.click();
    expect(quiz.asked()).not.toBe(kana);
    expect(quiz.status()).toBe("");
  });

  test("can be answered with the keys 1 to 4", () => {
    const quiz = open();
    const kana = quiz.asked();
    const right = quiz.choices().findIndex((b) => b.textContent === toRomaji(kana));
    quiz.node.dispatchEvent(new KeyboardEvent("keydown", { key: String(right + 1), bubbles: true }));
    expect(quiz.asked()).not.toBe(kana);
  });

  test("reads the kana aloud only when asked, so the sound does not give it away", () => {
    const speak = vi.fn();
    const quiz = open({ speak });
    expect(quiz.node.querySelector("button.listen")).toBeNull();
    const kana = quiz.asked();
    quiz.choose(false);
    expect(speak).not.toHaveBeenCalled();
    quiz.node.querySelector<HTMLButtonElement>("button.listen")!.click();
    expect(speak).toHaveBeenCalledWith(kana);
  });

  test("says so when every kana is learned", () => {
    const store = memory({ "kana-hiragana": JSON.stringify(Object.fromEntries(ALL.filter((k) => k !== "あ").map((k) => [k, 2]))) });
    const quiz = open({ store, random: () => 0 });
    expect(quiz.asked()).toBe("あ");
    quiz.choose(true);
    expect(quiz.status()).toBe("Every hiragana learned. Keep going to stay sharp.");
  });
});

describe("the quiz in the kana chart", () => {
  const press = (chart: HTMLElement, name: string) => [...chart.querySelectorAll("button")].find((b) => b.textContent === name)!;

  test("takes the place of the chart, for the script that is shown", () => {
    const chart = kanaChart(undefined, memory());
    press(chart, "Katakana").click();
    press(chart, "Practise").click();
    expect(chart.querySelectorAll("button.kana")).toHaveLength(0);
    expect(chart.querySelector(".quiz .front")!.textContent).toMatch(/[ア-コ]/);
    press(chart, "Hiragana").click();
    expect(chart.querySelector(".quiz .front")!.textContent).toMatch(/[あ-こ]/);
    press(chart, "Practise").click();
    expect(chart.querySelector(".quiz")).toBeNull();
    expect(chart.querySelectorAll("button.kana")).toHaveLength(71);
  });
});
