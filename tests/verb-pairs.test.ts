// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import type { Entry } from "../src/dictionary";
import { pairOf, pairTable } from "../src/verb-pairs";
import type { Word } from "../src/words";

const verb = (base: string, reading: string, pos = "動詞"): Word => ({ surface: base, base, reading, romaji: "", pos });
const text = (word: Word, entries: Entry[] = []) => {
  const pair = pairOf(word, entries);
  return pair && [pair.noun, pair.does.verb, pair.happens.verb].join(" ");
};

describe("verbs that come in twos", () => {
  test("are found from either side", () => {
    expect(text(verb("開ける", "アケル"))).toBe("窓 開ける 開く");
    expect(text(verb("消える", "キエ"))).toBe("電気 消す 消える");
  });

  test("are found in kana by the word the dictionary puts first", () => {
    const start: Entry = { kanji: ["始まる"], kana: ["はじまる"], meanings: ["to begin"] };
    expect(text(verb("はじまる", "ハジマル"), [start])).toBe("会議 始める 始まる");
    expect(text(verb("はじまる", "ハジマル"))).toBeUndefined();
  });

  test("are told from other verbs written the same", () => {
    expect(text(verb("止める", "トメル"))).toBe("車 止める 止まる");
    expect(text(verb("止める", "ヤメル"))).toBeUndefined();
  });

  test("are not looked for among other words", () => {
    expect(text(verb("食べる", "タベル"))).toBeUndefined();
    expect(text(verb("止まる", "トマル", "名詞"))).toBeUndefined();
  });
});

test("the pair is shown with its particles and readings", () => {
  const rows = [...pairTable(pairOf(verb("開ける", "アケル"), [])!).querySelectorAll("tr")];
  expect(rows.map((row) => row.querySelector("th")!.textContent)).toEqual(["someone does it", "it happens"]);
  expect(rows.map((row) => row.querySelector("td")!.textContent)).toEqual(["窓を開あける", "窓が開あく"]);
});
