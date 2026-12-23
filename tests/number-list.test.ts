// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { numberList } from "../src/number-list";

describe("the numbers under a sentence", () => {
  test("are listed with their reading and meaning", () => {
    const list = numberList("3本で1,200円")!;
    const rows = [...list.querySelectorAll("li")].map((row) => [...row.querySelectorAll("span")].map((s) => s.textContent));
    expect(rows).toEqual([
      ["3本", "さんぼん", "sanbon", "3 long, thin things"],
      ["1,200円", "せんにひゃくえん", "sennihyakuen", "1,200 yen"],
    ]);
    expect(list.getAttribute("aria-label")).toBe("Numbers");
  });

  test("are read aloud as they are said", () => {
    const speak = vi.fn();
    const button = numberList("3本", speak)!.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("Listen to 3本");
    button.click();
    expect(speak).toHaveBeenCalledWith("さんぼん");
  });

  test("are listed once when they come twice", () => {
    expect(numberList("3本と3本")!.querySelectorAll("li")).toHaveLength(1);
  });

  test("are left out when there are none", () => {
    expect(numberList("猫です")).toBeUndefined();
  });
});
