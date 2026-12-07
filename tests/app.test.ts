// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import { startApp, type Engine } from "../src/app";

const word = (surface: string, pos = "名詞") => ({
  surface,
  base: surface,
  reading: surface,
  romaji: `r-${surface}`,
  pos,
});

const engine: Engine = {
  split: (text) =>
    text.split(" ").filter(Boolean).map((t) => word(t, t === "。" ? "記号" : t === "た" ? "助動詞" : "名詞")),
  lookup: (w) =>
    w.surface === "食べ物" ? [{ kanji: [], kana: [], meanings: ["food", "b", "c", "d"] }] : [],
};

async function open(load = async () => engine) {
  const root = document.createElement("div");
  await startApp(root, load);
  const type = (text: string) => {
    const input = root.querySelector("textarea")!;
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  const cards = () => [...root.querySelectorAll("article")].map((a) => a.textContent);
  const status = () => root.querySelector("[role=status]")!.textContent;
  return { root, type, cards, status };
}

describe("the app screen", () => {
  test("shows loading until the dictionary is ready", () => {
    const root = document.createElement("div");
    void startApp(root, () => new Promise(() => {}));
    expect(root.textContent).toContain("Loading");
    expect(root.querySelector("textarea")!.disabled).toBe(true);
  });

  test("says so when loading fails", async () => {
    const app = await open(async () => {
      throw new Error("offline");
    });
    expect(app.status()).toContain("Could not load");
  });

  test("shows one card per word and skips punctuation", async () => {
    const app = await open();
    app.type("食べ物 猫 。");
    expect(app.cards()).toHaveLength(2);
  });

  test("shows script, romaji and at most three meanings", async () => {
    const app = await open();
    app.type("食べ物");
    const [card] = app.cards();
    expect(card).toContain("kanji + hiragana");
    expect(card).toContain("r-食べ物");
    expect(app.root.querySelectorAll("li")).toHaveLength(3);
  });

  test("labels missing meanings and grammar endings", async () => {
    const app = await open();
    app.type("猫 た");
    expect(app.cards()[0]).toContain("No meaning found");
    expect(app.cards()[1]).toContain("Grammar ending");
  });

  test("clears the cards when the text is erased", async () => {
    const app = await open();
    app.type("猫");
    app.type("");
    expect(app.cards()).toEqual([]);
  });

  test("shows typed markup as text", async () => {
    const app = await open();
    app.type("<img>");
    expect(app.root.querySelector("img")).toBeNull();
  });
});
