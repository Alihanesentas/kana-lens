// @vitest-environment happy-dom
// What a number with its counter means goes before what the dictionary says of the same characters:
// 五分 is five minutes far more often than half.
import { beforeAll, describe, expect, test } from "vitest";
import { card } from "../src/cards";
import { createDictionary, type Entry } from "../src/dictionary";
import { wordsToSave } from "../src/save-all";
import { savedWords } from "../src/saved";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});
const DICTIONARY: Entry[] = [
  { kanji: ["五分"], kana: ["ごぶ"], meanings: ["half; 50%"] },
  { kanji: ["十分"], kana: ["じゅうぶん"], meanings: ["enough"] },
  { kanji: ["三日"], kana: ["みっか"], meanings: ["3rd day of the month"] },
  { kanji: ["人気"], kana: ["にんき"], meanings: ["popularity"] },
];
const lookup = createDictionary(DICTIONARY);
const first = (text: string, surface: string) => split(text).find((w) => w.surface === surface)!;
const meanings = (word: Word) => [...card(word, lookup(word), "noun").querySelectorAll(".body li")].map((li) => li.textContent);

describe("the card of a number", () => {
  test("says what is counted, and not what else the characters can be read as", () => {
    expect(meanings(first("五分待つ", "五分"))).toEqual(["5 minutes"]);
    expect(meanings(first("駅まで十分かかる", "十分"))).toEqual(["10 minutes"]);
    expect(meanings(first("歩いて十分です", "十分"))).toEqual(["10 minutes"]);
    expect(meanings(first("これで十分です", "十分"))).toEqual(["enough"]);
  });

  test("says it before what the dictionary adds", () => {
    expect(meanings(first("三日かかる", "三日"))).toEqual(["3 days, or the 3rd", "3rd day of the month"]);
  });
});

test("ひとけ is no popularity", () => {
  expect(meanings(first("人気のない道", "人気"))).toEqual(["sign of people about"]);
  expect(meanings(first("人気の歌手", "人気"))).toEqual(["popularity"]);
});

test("a number is saved with what it counts", () => {
  const saved = savedWords({ getItem: () => null, setItem: () => {} });
  const word = first("三日かかる", "三日");
  card(word, lookup(word), "noun", undefined, saved).querySelector<HTMLButtonElement>("button.save")!.click();
  expect(saved.list()[0]!.meaning).toBe("3 days, or the 3rd");
  for (const each of wordsToSave([word], lookup)) expect(each.meaning).toBe("3 days, or the 3rd");
});
