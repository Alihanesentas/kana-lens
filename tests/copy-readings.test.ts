// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { copyButton, textWithReadings } from "../src/copy-readings";
import type { Word } from "../src/words";

const word = (surface: string, reading: string): Word => ({ surface, base: surface, reading, romaji: "", pos: "名詞" });
const words = [word("私", "ワタシ"), word("は", "ハ"), word("食べ物", "タベモノ"), word("が", "ガ"), word("好き", "スキ")];

test("each run of kanji has its reading after it, and the rest stays as it is", () => {
  expect(textWithReadings("私は、食べ物が好き！", words)).toBe("私(わたし)は、食(た)べ物(もの)が好(す)き！");
});

describe("the button", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test("copies, says so and is itself again", async () => {
    const copy = vi.fn(async () => {});
    const button = copyButton("私は", words, copy);
    button.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copy).toHaveBeenCalledWith("私(わたし)は");
    expect(button.textContent).toBe("Copied");
    await vi.advanceTimersByTimeAsync(2000);
    expect(button.textContent).toBe("Copy");
  });

  test("says when it could not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const button = copyButton("私は", words, async () => Promise.reject(new Error("no")));
    button.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(button.textContent).toBe("Could not copy");
  });
});
