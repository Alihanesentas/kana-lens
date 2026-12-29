// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { card, expandable, type Engine } from "../src/cards";
import type { Entry } from "../src/dictionary";
import { moreMeanings } from "../src/more-meanings";
import type { Word } from "../src/words";

const word: Word = { surface: "はし", base: "はし", reading: "ハシ", romaji: "hashi", pos: "名詞" };
const bridge: Entry = { kanji: ["橋"], kana: ["はし"], meanings: ["bridge"] };
const chopsticks: Entry = { kanji: ["箸"], kana: ["はし"], meanings: ["chopsticks"] };
const take: Entry = { kanji: ["取る", "執る"], kana: ["とる"], meanings: ["to take", "to pass", "to get", "to remove", "to steal"] };
const loan: Entry = { kanji: [], kana: ["コーヒー"], meanings: ["coffee"] };

const rows = (node?: HTMLElement) =>
  [...(node?.querySelectorAll(".entry") ?? [])].map((row) => [row.querySelector(".written")!.textContent, ...[...row.querySelectorAll("li")].map((li) => li.textContent)]);

describe("all the meanings of a word", () => {
  test("lists each word that is written so, with its kanji and reading", () => {
    expect(rows(moreMeanings([bridge, chopsticks]))).toEqual([["橋はし", "bridge"], ["箸はし", "chopsticks"]]);
  });

  test("lists what does not fit on the card", () => {
    const node = moreMeanings([take])!;
    expect(rows(node)).toEqual([["取るとる", "to take", "to pass", "to get", "to remove", "to steal"]]);
    expect(node.querySelector("summary")!.textContent).toBe("All 5 meanings");
  });

  test("gives the reading that was looked up when a word has several", () => {
    const beak: Entry = { kanji: ["嘴"], kana: ["くちばし", "はし"], meanings: ["beak"] };
    expect(rows(moreMeanings([bridge, beak], "はし"))[1]).toEqual(["嘴はし", "beak"]);
    expect(rows(moreMeanings([bridge, beak], "嘴"))[1]).toEqual(["嘴くちばし", "beak"]);
  });

  test("writes a word without kanji once", () => {
    expect(rows(moreMeanings([loan, bridge]))[0]).toEqual(["コーヒー", "coffee"]);
  });

  test("is left out when the card already says it all", () => {
    expect(moreMeanings([])).toBeUndefined();
    expect(moreMeanings([bridge])).toBeUndefined();
    expect(moreMeanings([{ ...take, meanings: ["a", "b", "c"] }])).toBeUndefined();
  });

  test("keeps the card open when it is pressed", () => {
    const engine = { split: () => [], lookup: () => [bridge, chopsticks] } as Engine;
    const node = expandable(card(word, [bridge, chopsticks], "noun"), word, engine);
    node.click();
    const details = node.querySelector<HTMLElement>(".more .meanings")!;
    details.querySelector("summary")!.click();
    expect(node.getAttribute("aria-expanded")).toBe("true");
  });

  test("is left out for the て of a te-form, whose entry is of another て", () => {
    const te: Word = { ...word, surface: "て", base: "て", pos: "助詞", detail: "接続助詞", notes: ["te-form"] };
    const node = expandable(card(te, [], "particle"), te, { split: () => [], lookup: () => [take] } as Engine);
    node.click();
    expect(node.querySelector(".meanings")).toBeNull();
  });

  test("goes for a particle too, whose meanings are its own", () => {
    const lookup = vi.fn(() => [{ kanji: [], kana: ["に"], meanings: ["at", "to", "for", "by"] }]);
    const ni: Word = { ...word, surface: "に", base: "に", pos: "助詞" };
    const node = expandable(card(ni, lookup(), "particle"), ni, { split: () => [], lookup } as Engine);
    node.click();
    expect(rows(node)).toEqual([["に", "at", "to", "for", "by"]]);
  });
});
