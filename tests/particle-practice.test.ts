// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { choicesFor, particleButton, particlesOf } from "../src/particle-practice";
import type { Word } from "../src/words";

const w = (surface: string, pos: string, detail = ""): Word => ({ surface, base: surface, reading: surface, romaji: surface, pos, detail });
const TEXT = "私は学校で日本語を習う。";
const WORDS = [
  w("私", "名詞", "代名詞"), w("は", "助詞", "係助詞"), w("学校", "名詞"), w("で", "助詞", "格助詞"),
  w("日本語", "名詞"), w("を", "助詞", "格助詞"), w("習う", "動詞", "自立"),
];

describe("the particles asked for", () => {
  test("are those that say what a word does in the sentence", () => {
    expect(particlesOf(WORDS)).toEqual([1, 3, 5]);
  });

  test("leave out endings, and the が and て that join two sentences", () => {
    const words = [w("来", "動詞"), w("て", "助詞", "接続助詞"), w("が", "助詞", "接続助詞"), w("か", "助詞", "終助詞"), w("よ", "助詞", "終助詞"), w("の", "助詞", "終助詞"), w("に", "名詞")];
    expect(particlesOf(words)).toEqual([]);
    // のに is "although" as a whole.
    expect(particlesOf([w("雨", "名詞"), w("な", "助動詞"), w("の", "名詞", "非自立"), w("に", "助詞", "格助詞")])).toEqual([]);
  });

  test("come with three others, none of which could stand there too", () => {
    for (let i = 0; i < 100; i++) {
      const choices = choicesFor("は", Math.random);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain("は");
      expect(choices).not.toContain("が");
      expect(choices).not.toContain("も");
    }
    expect(choicesFor("に", () => 0)).not.toContain("へ");
    expect(choicesFor("へ", () => 0)).not.toContain("に");
    expect(choicesFor("の", () => 0)).toHaveLength(4);
  });

  test("offer は and の only where they would be wrong: most nouns could be the topic or own the next one", () => {
    const { node, choose, options } = (() => {
      const node = document.createElement("div");
      particleButton("学校で日本語を習う。", WORDS.slice(2), node)!.click();
      const options = () => [...node.querySelectorAll<HTMLButtonElement>(".choices button")];
      return { node, options, choose: (p: string) => options().find((b) => b.textContent === p)!.click() };
    })();
    for (let i = 0; i < 60; i++) {
      const offered = options().map((b) => b.textContent);
      expect(offered).not.toContain("は");
      expect(offered).not.toContain("の");
      choose("で");
      choose("を");
      [...node.querySelectorAll("button")].find((b) => b.textContent === "Again")!.click();
    }
  });
});

describe("practising the particles of a sentence", () => {
  function open(text = TEXT, words = WORDS) {
    const node = document.createElement("div");
    node.className = "sentence";
    const button = particleButton(text, words, node, () => 0.5)!;
    node.append(button);
    document.body.append(node);
    button.click();
    const gaps = () => [...node.querySelectorAll(".practice .gap")].map((g) => g.textContent);
    const options = () => [...node.querySelectorAll<HTMLButtonElement>(".practice .choices button")];
    const choose = (particle: string) => options().find((b) => b.textContent === particle)!.click();
    const wrong = (right: string) => options().find((b) => b.textContent !== right)!;
    const status = () => node.querySelector(".practice [role=status]")!.textContent;
    return { node, button, gaps, options, choose, wrong, status };
  }

  test("leaves a gap for each and keeps the rest of the text", () => {
    const { node, gaps, button } = open();
    expect(node.querySelector(".practice .text")!.textContent).toBe("私＿学校＿日本語＿習う。");
    expect(gaps()).toEqual(["＿", "＿", "＿"]);
    expect(node.querySelectorAll(".gap.now")).toHaveLength(1);
    expect(node.classList.contains("practising")).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  test("fills a gap with the right particle and says what it does", () => {
    const { gaps, choose, status, node } = open();
    choose("は");
    expect(gaps()).toEqual(["は", "＿", "＿"]);
    expect(status()).toBe("は marks the topic.");
    expect(node.querySelectorAll(".gap")[1]!.classList.contains("now")).toBe(true);
  });

  test("crosses out a wrong one and lets the reader try again", () => {
    const { gaps, choose, wrong, status } = open();
    const button = wrong("は");
    button.click();
    expect(gaps()[0]).toBe("＿");
    expect(button.disabled).toBe(true);
    expect(status()).toBe(`Not ${button.textContent} in this sentence. Try another.`);
    choose("は");
    choose("で");
    choose("を");
    expect(status()).toBe("を marks the object. 2 of 3 right the first time.");
  });

  test("ends with the whole sentence, and can be done again", () => {
    const { node, choose, options, status, gaps } = open();
    ["は", "で", "を"].forEach(choose);
    expect(node.querySelector(".practice .text")!.textContent).toBe(TEXT);
    expect(status()).toBe("を marks the object. All 3 right the first time.");
    expect(options()).toHaveLength(0);
    [...node.querySelectorAll("button")].find((b) => b.textContent === "Again")!.click();
    expect(gaps()).toEqual(["＿", "＿", "＿"]);
  });

  test("goes away with a second press", () => {
    const { node, button } = open();
    button.click();
    expect(node.querySelector(".practice")).toBeNull();
    expect(node.classList.contains("practising")).toBe(false);
  });

  test("is not offered for a text without particles", () => {
    expect(particleButton("猫", [w("猫", "名詞")], document.createElement("div"))).toBeUndefined();
  });

  test("keeps the place of a particle that also stands inside a word", () => {
    const words = [w("はは", "名詞"), w("は", "助詞", "係助詞"), w("いる", "動詞")];
    expect(open("はははいる", words).node.querySelector(".practice .text")!.textContent).toBe("はは＿いる");
  });
});
