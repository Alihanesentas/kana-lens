// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import { startApp, type Engine } from "../src/app";
import { seenIn, sentenceAround } from "../src/seen-in";

describe("the sentence a word was met in", () => {
  test("is the one of the text that holds the word", () => {
    expect(sentenceAround("今日は寒い。猫が寝ている。犬もいる。", "猫")).toBe("猫が寝ている。");
    expect(sentenceAround("猫はどこ？ここだ！", "ここ")).toBe("ここだ！");
    expect(sentenceAround("「今日は寒い。」と言った", "寒い")).toBe("「今日は寒い。」");
    expect(sentenceAround("  猫が寝ている ", "猫")).toBe("猫が寝ている");
  });

  test("is nothing when the word stood alone or is not there", () => {
    expect(sentenceAround("猫", "猫")).toBeUndefined();
    expect(sentenceAround("猫。", "猫")).toBeUndefined();
    expect(sentenceAround("犬がいる。", "猫")).toBeUndefined();
  });

  test("is nothing when it is too long to be an example", () => {
    expect(sentenceAround("猫" + "あ".repeat(200), "猫")).toBeUndefined();
  });

  test("is shown with the word marked", () => {
    const node = seenIn("猫が寝ている。", "猫");
    expect(node.lang).toBe("ja");
    expect(node.textContent).toBe("猫が寝ている。");
    expect(node.querySelector("mark")!.textContent).toBe("猫");
  });
});

describe("saving a word from a text", () => {
  const word = (surface: string) => ({ surface, base: surface, reading: surface, romaji: surface, pos: "名詞" });
  const engine: Engine = { split: (text) => text.split(" ").filter(Boolean).map(word), lookup: () => [] };
  const start = async (saved: unknown[] = []) => {
    const data = new Map([["saved", JSON.stringify(saved)]]);
    const files: string[] = [];
    const root = document.createElement("div");
    await startApp(root, async () => engine, {
      store: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) },
      saveFile: async (_, text) => void files.push(text),
    });
    const type = (text: string) => {
      const input = root.querySelector("textarea")!;
      input.value = text;
      input.dispatchEvent(new Event("input"));
    };
    const press = (name: string) => [...root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name)!.click();
    return { root, type, press, files, kept: () => JSON.parse(data.get("saved")!) };
  };
  const cat = { surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat", sentence: "猫が寝ている。" };
  const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };

  test("keeps the sentence with it, and takes both away again", async () => {
    const app = await start();
    app.type("猫 が 寝ている");
    app.root.querySelector<HTMLButtonElement>("article button.save")!.click();
    expect(app.kept()[0]).toMatchObject({ surface: "猫", sentence: "猫 が 寝ている" });
    app.root.querySelector<HTMLButtonElement>("article button.save")!.click();
    expect(app.kept()).toEqual([]);
  });

  test("keeps no sentence for a word on its own", async () => {
    const app = await start();
    app.type("猫");
    app.root.querySelector<HTMLButtonElement>("article button.save")!.click();
    expect(app.kept()[0]).not.toHaveProperty("sentence");
  });

  test("shows it in a review only with the answer", async () => {
    const app = await start([cat, dog]);
    app.press("Review");
    expect(app.root.querySelector(".review")!.textContent).not.toContain("寝ている");
    app.press("Show answer");
    expect(app.root.querySelector(".review .seen-in")!.textContent).toBe("猫が寝ている。");
    app.press("Got it");
    app.press("Show answer");
    expect(app.root.querySelector(".review .seen-in")).toBeNull();
  });

  test("gives Anki a column for it, only when there is one", async () => {
    const app = await start([cat, dog]);
    app.press("Export");
    expect(app.files[0]).toBe("#separator:tab\n#html:false\n#columns:Word\tReading\tRomaji\tMeaning\tSentence\n猫\tねこ\tneko\tcat\t猫が寝ている。\n犬\tいぬ\tinu\tdog\t\n");
    const plain = await start([dog]);
    plain.press("Export");
    expect(plain.files[0]).toContain("#columns:Word\tReading\tRomaji\tMeaning\n");
  });

  test("leaves out a stored word whose sentence is no text", async () => {
    const app = await start([{ ...cat, sentence: 3 }, dog]);
    expect(app.root.querySelectorAll(".saved li")).toHaveLength(1);
  });
});
