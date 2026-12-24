// @vitest-environment happy-dom
import { beforeAll, describe, expect, test } from "vitest";
import { alsoRight, orderButton } from "../src/order-practice";
import { phrases } from "../src/phrases";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];
beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
});

const right = (text: string, order: number[]) => {
  const words = split(text);
  return alsoRight(phrases(words).map((p) => ({ ...p, first: words[p.words[0]!]!, last: words[p.words.at(-1)!]! })), order);
};

describe("another order", () => {
  test("is right when only what the predicate goes with moves", () => {
    expect(right("私は図書館で本を読みます", [0, 1, 2, 3])).toBe(true);
    expect(right("私は図書館で本を読みます", [1, 0, 2, 3])).toBe(true);
    expect(right("私は図書館で本を読みます", [2, 0, 1, 3])).toBe(true);
  });

  test("is not with the predicate anywhere but at the end", () => {
    expect(right("私は図書館で本を読みます", [0, 1, 3, 2])).toBe(false);
  });

  test("keeps an owner before what it owns", () => {
    // 友達の / 本を / 学校で / 読みます
    expect(right("友達の本を学校で読みます", [2, 0, 1, 3])).toBe(true);
    expect(right("友達の本を学校で読みます", [1, 0, 2, 3])).toBe(false);
  });

  test("keeps together what describes a noun", () => {
    // 母が / 作った / ケーキを / 食べました
    expect(right("母が作ったケーキを食べました", [2, 0, 1, 3])).toBe(false);
  });

  test("keeps together what is done before の makes a noun of it", () => {
    // 部屋で / 本を / 読むのが / 好きです
    expect(right("部屋で本を読むのが好きです", [0, 2, 1, 3])).toBe(false);
  });

  test("keeps each part of a longer sentence to itself", () => {
    // 朝 / パンを / 食べて / 学校へ / 行きます
    expect(right("家でパンを食べて学校へ行きます", [1, 0, 2, 3, 4])).toBe(true);
    expect(right("家でパンを食べて学校へ行きます", [3, 1, 2, 0, 4])).toBe(false);
  });
});

describe("the practice", () => {
  function open(text = "私は図書館で本を読みます。") {
    const node = document.createElement("div");
    const button = orderButton(split(text), node, () => 0)!;
    node.append(button);
    button.click();
    const texts = (at: string) => [...node.querySelectorAll(`${at} button`)].map((b) => b.textContent);
    const tap = (phrase: string) => [...node.querySelectorAll<HTMLButtonElement>(".choices button")].find((b) => b.textContent === phrase)!.click();
    const status = () => node.querySelector("[role=status]")!.textContent;
    return { node, button, placed: () => texts(".placed"), offered: () => texts(".choices:not(.placed)"), tap, status };
  }

  test("offers the phrases, never in their own order", () => {
    const { offered, placed } = open();
    expect(offered()).toEqual(["図書館で", "本を", "読みます", "私は"]);
    expect(placed()).toEqual([]);
  });

  test("ends when they stand as in the text", () => {
    const { tap, status, placed, node } = open();
    ["私は", "図書館で", "本を", "読みます"].forEach(tap);
    expect(placed()).toEqual(["私は", "図書館で", "本を", "読みます"]);
    expect(status()).toBe("Right, as in the text.");
    expect([...node.querySelectorAll("button")].some((b) => b.textContent === "Again")).toBe(true);
  });

  test("takes another right order", () => {
    const { tap, status } = open();
    ["図書館で", "私は", "本を", "読みます"].forEach(tap);
    expect(status()).toBe("Also right. The text has 私は図書館で本を読みます.");
  });

  test("tells what stands elsewhere, and lets it be taken back", () => {
    const { tap, status, placed, offered } = open();
    ["私は", "読みます", "本を", "図書館で"].forEach(tap);
    expect(status()).toMatch(/^Not the order of the text: 読みます stands elsewhere/);
    tap("読みます");
    expect(placed()).toEqual(["私は", "本を", "図書館で"]);
    expect(offered()).toEqual(["読みます"]);
    tap("読みます");
    expect(status()).toMatch(/^Also right/);
  });

  test("goes away with a second press", () => {
    const { node, button } = open();
    button.click();
    expect(node.querySelector(".practice")).toBeNull();
    expect(node.classList.contains("practising")).toBe(false);
  });

  test("takes the first sentence that can be mixed up", () => {
    expect(open("はい。私は図書館で本を読みます。").offered()).toHaveLength(4);
  });

  test("is not offered for a short text", () => {
    expect(orderButton(split("猫が好きです"), document.createElement("div"))).toBeUndefined();
  });
});
