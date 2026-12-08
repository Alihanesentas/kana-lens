// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { kanaChart, KANA_ROWS } from "../src/kana-chart";

const cells = (chart: HTMLElement) =>
  [...chart.querySelectorAll<HTMLButtonElement>("button.kana")].map((b) => b.querySelector(".char")!.textContent);

describe("the kana chart", () => {
  test("has the 46 basic kana, then the voiced ones", () => {
    const basic = KANA_ROWS.slice(0, 11).flat().filter(Boolean);
    expect(basic).toHaveLength(46);
    expect(KANA_ROWS.flat().filter(Boolean)).toHaveLength(71);
  });

  test("shows hiragana with romaji and switches to katakana", () => {
    const chart = kanaChart();
    expect(cells(chart)[0]).toBe("あ");
    expect(chart.querySelector("button.kana .romaji")!.textContent).toBe("a");
    [...chart.querySelectorAll("button")].find((b) => b.textContent === "Katakana")!.click();
    expect(cells(chart)[0]).toBe("ア");
    expect(cells(chart)).toContain("ン");
    expect(cells(chart)).toHaveLength(71);
  });

  test("reads a kana aloud when it is clicked", () => {
    const speak = vi.fn();
    const chart = kanaChart(speak);
    const shi = [...chart.querySelectorAll<HTMLButtonElement>("button.kana")].find((b) => b.textContent!.startsWith("し"))!;
    expect(shi.textContent).toBe("しshi");
    shi.click();
    expect(speak).toHaveBeenCalledWith("し");
  });

  test("keeps empty places in the grid", () => {
    const chart = kanaChart();
    const yaRow = [...chart.querySelectorAll(".grid > *")].slice(35, 40);
    expect(yaRow.map((c) => c.textContent)).toEqual(["やya", "", "ゆyu", "", "よyo"]);
  });
});
