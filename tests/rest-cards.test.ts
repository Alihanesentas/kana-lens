// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { startApp } from "../src/app";
import type { Entry } from "../src/dictionary";
import type { Word } from "../src/words";

const word = (surface: string): Word => ({ surface, base: surface, reading: surface, romaji: surface, pos: "名詞" });

test("a card without a meaning gets one once the rest of the dictionary has answered", async () => {
  const known = new Map<string, Entry[]>([["猫", [{ kanji: ["猫"], kana: ["ねこ"], meanings: ["cat"] }]]]);
  let answer = (_: boolean) => {};
  const rest = () => new Promise<boolean>((resolve) => (answer = resolve));
  const store = new Map<string, string>();
  const root = document.createElement("div");
  const load = async () => ({ split: () => [word("猫"), word("その後")], lookup: (w: Word) => known.get(w.base) ?? [], rest });
  await startApp(root, load, { store: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => void store.set(key, value) } });
  const input = root.querySelector("textarea")!;
  input.value = "猫その後";
  input.dispatchEvent(new Event("input"));
  const cards = [...root.querySelectorAll("article")];
  const meanings = () => cards.map((card) => card.querySelector(".body li, .body .empty")!.textContent);
  expect(meanings()).toEqual(["cat", "No meaning found"]);
  cards[1]!.click();

  known.set("その後", [{ kanji: ["その後"], kana: ["そのご"], meanings: ["after that"] }]);
  answer(true);
  await Promise.resolve();
  await Promise.resolve();
  expect(meanings()).toEqual(["cat", "after that"]);
  // It stays open, and is saved with its meaning.
  expect(cards[1]!.querySelector(".more")).not.toBeNull();
  cards[1]!.querySelector<HTMLButtonElement>("button.save")!.click();
  expect([...store.values()].join()).toContain("after that");
});
