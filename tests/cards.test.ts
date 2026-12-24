// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { card } from "../src/cards";
import type { Word } from "../src/words";

test("the て of a te-form is explained and not taken for the って that quotes", () => {
  const te: Word = { surface: "て", base: "て", reading: "テ", romaji: "te", pos: "助詞", detail: "接続助詞", notes: ["te-form: links to what follows"] };
  const quote = { kanji: [], kana: ["って", "て"], meanings: ["you said; he said"] };
  const node = card(te, [quote], "conjunctive particle");
  expect(node.querySelector(".body")!.textContent).toBe("te-form: links to what followshiragana");
});

test("another particle keeps its meanings beside its note", () => {
  const de: Word = { surface: "で", base: "で", reading: "デ", romaji: "de", pos: "助詞", detail: "格助詞", notes: ["particle (at, in, by) or linking “is” (and)"] };
  const node = card(de, [{ kanji: [], kana: ["で"], meanings: ["at; in"] }], "particle");
  expect([...node.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["at; in"]);
});
