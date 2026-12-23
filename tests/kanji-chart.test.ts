// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { startApp, type Engine, type Store } from "../src/app";
import { createKanjiLookup, type Kanji } from "../src/kanji";
import { kanjiChart } from "../src/kanji-chart";

const kanji = (char: string, grade?: number, frequency?: number): Kanji => ({ char, meanings: [`m-${char}`, "x"], on: [], kun: [], strokes: 1, grade, frequency });
const LIST = [kanji("王", 1, 700), kanji("日", 1, 1), kanji("一", 1, 2), kanji("友", 2, 600), kanji("喫", 8, 1200), kanji("之", 9, 9), kanji("亂")];

function memory(start: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...start };
  return { data, getItem: (key) => data[key] ?? null, setItem: (key, value) => void (data[key] = value) };
}

function open(store?: Store) {
  const choose = vi.fn();
  const node = kanjiChart(LIST, choose, store);
  const cells = () => [...node.querySelectorAll<HTMLButtonElement>(".cells button")];
  const press = (name: string) => [...node.querySelectorAll("button")].find((b) => b.textContent === name)!.click();
  return { node, choose, cells, chars: () => cells().map((b) => b.textContent).join(""), press, count: () => node.querySelector(".count")!.textContent };
}

describe("the kanji chart", () => {
  test("shows the kanji of a school grade, the most common first", () => {
    const chart = open();
    expect(chart.chars()).toBe("日一王");
    expect(chart.cells()[0]!.title).toBe("m-日, x");
    chart.press("2");
    expect(chart.chars()).toBe("友");
    expect([...chart.node.querySelectorAll(".tabs button[aria-pressed=true]")].map((b) => b.textContent)).toEqual(["2"]);
  });

  test("puts those taught later under 7+, and leaves out the ones for names", () => {
    const chart = open();
    chart.press("7+");
    expect(chart.chars()).toBe("喫");
  });

  test("opens a kanji when it is pressed", () => {
    const chart = open();
    chart.cells()[0]!.click();
    expect(chart.choose).toHaveBeenCalledWith("日");
  });

  test("marks the ones already known, and keeps them on the device", () => {
    const store = memory();
    const chart = open(store);
    expect(chart.count()).toBe("0 of 3 known");
    chart.press("Mark known");
    chart.cells()[0]!.click();
    chart.cells()[1]!.click();
    chart.cells()[1]!.click();
    expect(chart.choose).not.toHaveBeenCalled();
    expect(chart.count()).toBe("1 of 3 known");
    expect(chart.cells().map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    const later = open(store);
    expect(later.count()).toBe("1 of 3 known");
    expect(later.cells()[0]!.classList.contains("known")).toBe(true);
    later.cells()[0]!.click();
    expect(later.choose).toHaveBeenCalledWith("日");
  });

  test("starts at the first grade not yet known", () => {
    expect(open(memory({ "known-kanji": "日一王" })).chars()).toBe("友");
    expect(open(memory({ "known-kanji": "日一王友喫" })).chars()).toBe("日一王");
  });

  test("works when nothing can be stored", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const chart = open({ getItem: () => null, setItem: () => { throw new Error("full"); } });
    chart.press("Mark known");
    chart.cells()[0]!.click();
    expect(chart.count()).toBe("1 of 3 known");
  });
});

describe("the chart in the app", () => {
  const engine: Engine = {
    split: (text) => (text ? [{ surface: text, base: text, reading: text, romaji: text, pos: "名詞" }] : []),
    lookup: () => [],
    kanji: createKanjiLookup(LIST),
  };
  const start = async (e = engine) => {
    const root = document.createElement("div");
    await startApp(root, async () => e);
    return { root, chart: root.querySelector<HTMLDetailsElement>("details.kanji-chart") };
  };

  test("is built when it is opened and hides while a text is read", async () => {
    const { root, chart } = await start();
    expect(chart!.querySelector("summary")!.textContent).toBe("Kanji by school grade");
    expect(chart!.querySelector(".cells")).toBeNull();
    chart!.open = true;
    chart!.dispatchEvent(new Event("toggle"));
    chart!.querySelector<HTMLButtonElement>(".cells button")!.click();
    expect(root.querySelector("textarea")!.value).toBe("日");
    expect(root.querySelectorAll("article")).toHaveLength(1);
    expect(chart!.hidden).toBe(true);
    const input = root.querySelector("textarea")!;
    input.value = "";
    input.dispatchEvent(new Event("input"));
    expect(chart!.hidden).toBe(false);
  });

  test("is not there without a list of kanji", async () => {
    expect((await start({ ...engine, kanji: undefined })).chart).toBeNull();
  });
});
