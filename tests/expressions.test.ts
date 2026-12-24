// @vitest-environment happy-dom
import { beforeAll, describe, expect, test, vi } from "vitest";
import { startApp } from "../src/app";
import { createDictionary, type Entry } from "../src/dictionary";
import { expressionList, expressionsIn } from "../src/expressions";
import { savedWords } from "../src/saved";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const entry = (kanji: string, kana: string, meaning: string): Entry => ({ kanji: kanji ? [kanji] : [], kana: [kana], meanings: [meaning] });
const lookup = createDictionary([
  entry("営業時間", "えいぎょうじかん", "business hours"),
  entry("営業", "えいぎょう", "business"),
  entry("時間", "じかん", "time"),
  entry("気をつける", "きをつける", "to be careful"),
  entry("焼き鳥", "やきとり", "yakitori"),
  entry("市内", "しない", "in the city"),
  entry("仕手", "して", "performer"),
  entry("板", "いた", "board"),
  entry("今日は", "こんにちは", "hello"),
  entry("", "そうです", "that is so"),
  entry("事がある", "ことがある", "to have occurred"),
  entry("何時から", "いつから", "since when"),
  entry("その方", "そのかた", "that person"),
  entry("食べられる", "たべられる", "to be able to eat"),
  entry("関係者", "かんけいしゃ", "person concerned"),
  entry("関係者以外", "かんけいしゃいがい", "all but those concerned"),
]);
const found = (text: string) => expressionsIn(split(text), lookup).map((e) => `${e.text} ${e.written} ${e.entry.meanings[0]}`);

describe("words that mean something together", () => {
  test.each([
    ["営業時間", ["営業時間 営業時間 business hours"]],
    ["気をつけて帰る", ["気をつけ 気をつける to be careful"]],
    ["やきとりをください", ["やきとり やきとり yakitori"]],
  ])("are found in %s", (text, expected) => {
    expect(found(text)).toEqual(expected);
  });

  test("are not found where the same letters mean something else", () => {
    expect(found("会議は何時からですか")).toEqual([]);
    expect(found("その方がいい")).toEqual([]);
    expect(found("その方に聞く")).toEqual(["その方 その方 that person"]);
    expect(found("肉は食べられません")).toEqual([]);
  });

  test("the longest goes before its parts, and each is told once", () => {
    expect(found("関係者以外は営業時間、営業時間")).toEqual(["関係者以外 関係者以外 all but those concerned", "営業時間 営業時間 business hours"]);
  });

  test.each(["早くしないと", "掃除をしている", "言っていた", "今日はいい天気", "そうですか", "行ったことがある", "営業", ""])("are not made up in %s", (text) => {
    expect(found(text)).toEqual([]);
  });

  test("take little time for a long text", () => {
    const words = split("営業時間に気をつけてください。".repeat(300));
    const start = performance.now();
    expressionsIn(words, lookup);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("the list of them", () => {
  const store = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  test("tells how each is written, read and what it means", () => {
    const speak = vi.fn();
    const node = expressionList(split("営業時間"), lookup, { speak })!;
    const row = node.querySelector("li")!;
    expect(row.querySelector(".written")!.textContent).toBe("営業時間えいぎょうじかん");
    expect(row.querySelector(".meaning")!.textContent).toBe("business hours");
    row.querySelector<HTMLButtonElement>("button.listen")!.click();
    expect(speak).toHaveBeenCalledWith("えいぎょうじかん");
  });

  test("saves one in its dictionary form", () => {
    const saved = savedWords(store());
    const node = expressionList(split("気をつけてください"), lookup, { saved })!;
    const button = [...node.querySelectorAll("button")].find((b) => b.textContent === "Save")!;
    expect(button.getAttribute("aria-label")).toBe("Save 気をつける");
    button.click();
    expect(saved.list()).toEqual([{ surface: "気をつける", reading: "キヲツケル", romaji: "kiwotsukeru", meaning: "to be careful" }]);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    button.click();
    expect(saved.list()).toEqual([]);
  });

  test("stands under the phrases of its sentence", async () => {
    const root = document.createElement("div");
    await startApp(root, async () => ({ split, lookup }), {});
    const input = root.querySelector("textarea")!;
    input.value = "営業時間";
    input.dispatchEvent(new Event("input"));
    expect(root.querySelector(".phrases")!.nextElementSibling!.className).toBe("expressions");
    input.value = "犬";
    input.dispatchEvent(new Event("input"));
    expect(root.querySelector(".expressions")).toBeNull();
  });
});
