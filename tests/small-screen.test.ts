// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { card } from "../src/cards";
import type { Word } from "../src/words";

let style: HTMLStyleElement;
beforeEach(() => {
  style = document.createElement("style");
  style.textContent = readFileSync("src/style.css", "utf8");
  document.head.append(style);
});
afterEach(() => {
  style.remove();
  document.body.replaceChildren();
});
const at = (width: number) => (window as unknown as { happyDOM: { setViewport: (size: { width: number }) => void } }).happyDOM.setViewport({ width });
const looks = (selector: string) => getComputedStyle(document.querySelector(selector)!);

describe("a saved word", () => {
  const show = () => {
    document.body.innerHTML = '<details class="saved" open><div class="find"><input type="search"></div><ul><li><button class="word"></button><span class="romaji"></span><span class="meaning"></span><button class="remove"></button></li></ul></details>';
  };

  test("has its meaning on a line of its own on a phone, where a long word would leave it no room", () => {
    at(360);
    show();
    expect(looks(".saved .meaning").gridRow).toBe("2");
    at(1024);
    show();
    expect(looks(".saved .meaning").gridRow).not.toBe("2");
  });

  test("is looked for in a field as wide as the list", () => {
    show();
    expect(looks(".saved .find input").boxSizing).toBe("border-box");
  });
});

test("the button that saves the words of a text goes with their cards while practising", () => {
  document.body.innerHTML = '<section class="passage"><div class="sentence practising"></div><button class="save-all"></button><div class="cards"></div></section>';
  expect(looks(".cards").display).toBe("none");
  expect(looks(".save-all").display).toBe("none");
});

test("a number with its counter is not said to be in another script", () => {
  const word = (surface: string): Word => ({ surface, base: surface, reading: "エン", romaji: "en", pos: "名詞", meaning: "yen" });
  const script = (surface: string) => card(word(surface), [], "noun").querySelector(".script")?.textContent;
  expect(script("3,500円")).toBe("kanji");
  expect(script("3")).toBe("");
  expect(script("食べ物")).toBe("kanji + hiragana");
});
