// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import { ENOUGH, matches } from "../src/find-saved";
import { savedPanel } from "../src/lists";
import { savedWords, type SavedWord } from "../src/saved";

const word = (surface: string, reading: string, romaji: string, meaning: string): SavedWord => ({ surface, reading, romaji, meaning });
const tokyo = word("東京", "トウキョウ", "toukyou", "Tokyo");

describe("a saved word is found", () => {
  test.each(["東", "とうきょう", "トウキョ", "toukyou", "TOKYO", "  東京 ", ""])("by “%s”", (query) => {
    expect(matches(tokyo, query)).toBe(true);
  });
  test("and not by what it is not", () => {
    expect(matches(tokyo, "京都")).toBe(false);
    expect(matches(tokyo, "osaka")).toBe(false);
  });
});

describe("the field above the saved words", () => {
  function panel(count: number) {
    const kept = new Map<string, string>();
    const saved = savedWords({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) });
    const { node } = savedPanel(saved, () => {}, async () => {});
    for (let i = 0; i < count - 1; i++) saved.toggle(word(`語${i}`, `ゴ${i}`, `go${i}`, `word ${i}`));
    saved.toggle(tokyo);
    const input = () => node.querySelector<HTMLInputElement>(".find input");
    const type = (text: string) => {
      input()!.value = text;
      input()!.dispatchEvent(new Event("input"));
    };
    const shown = () => [...node.querySelectorAll<HTMLElement>("li")].filter((row) => !row.hidden).length;
    return { node, saved, input, type, shown };
  }

  test("is there only for a longer list", () => {
    expect(panel(ENOUGH).input()).toBeNull();
    expect(panel(ENOUGH + 1).input()).not.toBeNull();
  });

  test("leaves the matching ones, also after one was removed", () => {
    const { type, shown, saved, input, node } = panel(12);
    type("word");
    expect(shown()).toBe(11);
    saved.remove("語3");
    expect(input()!.value).toBe("word");
    expect(shown()).toBe(10);
    type("nothing");
    expect(shown()).toBe(0);
    expect(node.querySelector(".find [role=status]")!.textContent).toBe("No saved word matches “nothing”.");
  });
});
