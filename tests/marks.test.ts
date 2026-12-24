// @vitest-environment happy-dom
import { beforeAll, describe, expect, test } from "vitest";
import { startApp } from "../src/app";
import { compounds } from "../src/compounds";
import { createDictionary } from "../src/dictionary";
import { expressionsIn } from "../src/expressions";
import { sentencesOf, withoutMarks } from "../src/marks";
import { orderButton } from "../src/order-practice";
import { patternsIn } from "../src/patterns";
import { phrases } from "../src/phrases";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});
const words = (text: string) => withoutMarks(split(text));

describe("the words of a text without its marks", () => {
  test("keep the marks that came after them", () => {
    expect(words("「東京」、大阪。").map((w) => [w.surface, w.mark])).toEqual([["東京", "」、"], ["大阪", "。"]]);
  });

  test("are told apart by sentence", () => {
    expect(sentencesOf(words("雨だ。行く？はい。")).map((s) => s.map((w) => w.surface).join(""))).toEqual(["雨だ", "行く", "はい"]);
    expect(sentencesOf([])).toEqual([[]]);
  });
});

describe("a mark", () => {
  test("parts two nouns of a list", () => {
    expect(phrases(words("東京、大阪に行く")).map((p) => p.text)).toEqual(["東京", "大阪に", "行く"]);
    expect(phrases(words("東京駅に行く")).map((p) => p.text)).toEqual(["東京駅に", "行く"]);
  });

  test("leaves a particle with the noun in brackets", () => {
    expect(phrases(words("「猫」が好き")).map((p) => p.text)).toEqual(["猫が", "好き"]);
  });

  test("keeps words from meaning something together", () => {
    const lookup = (word: Word) => (word.base === "営業時間" ? [{ kanji: ["営業時間"], kana: ["えいぎょうじかん"], meanings: ["opening hours"] }] : []);
    expect(expressionsIn(words("営業時間"), lookup)).toHaveLength(1);
    expect(expressionsIn(words("営業、時間"), lookup)).toHaveLength(0);
  });

  test("lets no compound be fetched for the word before it", async () => {
    const asked: string[] = [];
    const get = (async (url: string) => (asked.push(url), { ok: true, json: async () => ({}) })) as never;
    await compounds("/c", get).load(words("営業、時間"));
    expect(asked).toEqual([]);
  });

  test("ends what a grammar pattern can reach over", () => {
    // まだ belongs to its own sentence, and no one is not doing it yet.
    expect(patternsIn(words("まだです。食べていない")).map((p) => p.name)).not.toContain("まだ〜ていない");
    expect(patternsIn(words("まだ食べていない")).map((p) => p.name)).toContain("まだ〜ていない");
  });

  test("ends the sentence whose phrases are put in order", () => {
    const node = document.createElement("div");
    orderButton(words("私は猫が好きです。明日学校に行きます。"), node, () => 0)!.click();
    expect([...node.querySelectorAll(".choices button")].map((b) => b.textContent).sort()).toEqual(["好きです", "猫が", "私は"].sort());
  });
});

test("the page keeps the sentences of a text apart", async () => {
  const root = document.createElement("div");
  await startApp(root, async () => ({ split, lookup: createDictionary([]) }));
  const input = root.querySelector("textarea")!;
  input.value = "私は猫が好きです。東京、大阪に行きます。";
  input.dispatchEvent(new Event("input"));
  expect([...root.querySelectorAll(".phrase .text")].map((n) => n.textContent)).toEqual(["私は", "猫が", "好きです", "東京", "大阪に", "行きます"]);
  [...root.querySelectorAll("button")].find((b) => b.textContent === "Word order")!.click();
  expect(root.querySelectorAll(".practice .choices button")).toHaveLength(3);
});

test("what is said in one sentence does not describe the next", () => {
  expect(phrases(words("猫が好きです。明日行く")).map((p) => p.role)).toEqual(["subject", "predicate", "time", "predicate"]);
  expect(phrases(words("母が作ったケーキ")).map((p) => p.role)[1]).toBe("describes the next word");
});
