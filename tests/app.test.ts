// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { startApp, type Engine, type Store } from "../src/app";
import type { OpenCamera } from "../src/camera";
import type { Found, ReadPhoto } from "../src/ocr";
import { TranslationError, type Reason } from "../src/google";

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

async function open(
  load = async () => engine,
  translate?: (text: string) => Promise<string>,
  readPhoto?: ReadPhoto,
  camera?: OpenCamera,
  speak?: (text: string) => void,
  store?: Store,
) {
  const root = document.createElement("div");
  await startApp(root, load, { translate, readPhoto, openCamera: camera, speak, store });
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
    expect(app.root.querySelectorAll("article li")).toHaveLength(3);
  });

  test("offers the kana chart while the box is empty", async () => {
    const app = await open();
    const chart = app.root.querySelector<HTMLDetailsElement>("details.kana")!;
    expect(chart.querySelector("summary")!.textContent).toBe("Kana chart");
    expect(chart.querySelector(".chart")).toBeNull();
    chart.open = true;
    chart.dispatchEvent(new Event("toggle"));
    expect(chart.querySelectorAll("button.kana")).toHaveLength(71);
    app.type("猫");
    expect(chart.hidden).toBe(true);
    app.type("");
    expect(chart.hidden).toBe(false);
  });

  test("names the class of each word under its reading", async () => {
    const app = await open();
    app.type("食べ物 た");
    const classes = [...app.root.querySelectorAll("article .class")].map((c) => c.textContent);
    expect(classes).toEqual(["noun", "auxiliary verb"]);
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

describe("texts on separate lines", () => {
  const passages = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(".passage")];

  test("each get their own sentence and row of cards, numbered", async () => {
    const app = await open();
    app.type("食べ物 猫\n\n犬");
    const [first, second] = passages(app.root);
    expect(passages(app.root)).toHaveLength(2);
    expect(first!.querySelector(".number")!.textContent).toBe("1");
    expect(first!.querySelectorAll(".cards article")).toHaveLength(2);
    expect(second!.querySelector(".number")!.textContent).toBe("2");
    expect(second!.querySelector(".sentence .original")!.textContent).toBe("犬");
    expect(second!.querySelectorAll(".cards article")).toHaveLength(1);
  });

  test("are not numbered when there is only one", async () => {
    const app = await open();
    app.type("猫");
    expect(passages(app.root)).toHaveLength(1);
    expect(app.root.querySelector(".number")).toBeNull();
  });

  test("link each sentence to its own cards", async () => {
    const app = await open();
    app.type("猫\n犬");
    const [first, second] = passages(app.root);
    second!.querySelector<HTMLElement>(".original .w")!.click();
    expect(second!.querySelector("article")!.classList.contains("flash")).toBe(true);
    expect(first!.querySelector("article")!.classList.contains("flash")).toBe(false);
  });

  test("share one furigana switch", async () => {
    const app = await open();
    app.type("猫\n犬");
    const toggles = () => [...app.root.querySelectorAll("button")].filter((b) => b.textContent === "Furigana");
    toggles()[1]!.click();
    expect(toggles().map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false"]);
  });
});

describe("the whole sentence", () => {
  test("is shown with its romaji above the word cards", async () => {
    const app = await open();
    app.type("食べ物 猫 。");
    const sentence = app.root.querySelector(".sentence")!;
    expect(sentence.textContent).toContain("食べ物 猫 。");
    expect(sentence.textContent).toContain("r-食べ物 r-猫");
    expect(sentence.textContent).not.toContain("r-。");
  });

  test("lists how its numbers are read", async () => {
    const app = await open();
    app.type("猫 3匹");
    const numbers = app.root.querySelector(".sentence .numbers")!;
    expect(numbers.textContent).toContain("さんびき");
    app.type("猫");
    expect(app.root.querySelector(".numbers")).toBeNull();
  });

  test("is hidden when there is no text", async () => {
    const app = await open();
    app.type("猫");
    app.type("  ");
    expect(app.root.querySelector(".sentence")).toBeNull();
  });

  test("explains a grammar ending on its card", async () => {
    const ending = { ...word("た", "助動詞"), notes: ["past"] };
    const app = await open(async () => ({ split: () => [ending], lookup: () => [] }));
    app.type("た");
    expect(app.cards()[0]).toContain("past");
    expect(app.cards()[0]).not.toContain("Grammar ending");
  });
});

describe("the kanji of a word", () => {
  const kanji = (char: string) =>
    ({
      東: { char: "東", meanings: ["east"], on: ["トウ"], kun: ["ひがし"], strokes: 8, grade: 2, frequency: 37 },
      京: { char: "京", meanings: ["capital"], on: ["キョウ"], kun: [], strokes: 8, grade: 9 },
    })[char];
  const withKanji = () => open(async () => ({ ...engine, kanji }));
  const parts = (root: HTMLElement) => [...root.querySelectorAll(".parts li")].map((li) => li.textContent);

  test("are hidden until the card is clicked", async () => {
    const app = await withKanji();
    app.type("東京");
    const card = app.root.querySelector("article")!;
    expect(card.getAttribute("aria-expanded")).toBe("false");
    expect(parts(app.root)).toEqual([]);
    card.click();
    expect(card.getAttribute("aria-expanded")).toBe("true");
    expect(parts(app.root)).toHaveLength(2);
  });

  test("show each character with its meaning, readings and strokes", async () => {
    const app = await withKanji();
    app.type("東京");
    app.root.querySelector("article")!.click();
    const [first, second] = parts(app.root);
    expect(first).toContain("東");
    expect(first).toContain("east");
    expect(first).toContain("トウ");
    expect(first).toContain("ひがし");
    expect(first).toContain("8 strokes");
    expect(second).toContain("capital");
  });

  test("show the kana ending of a reading without KANJIDIC's dot", async () => {
    const eat = { char: "食", meanings: ["eat"], on: ["ショク"], kun: ["た.べる", "-ぐい"], strokes: 9 };
    const app = await open(async () => ({ ...engine, kanji: () => eat }));
    app.type("食");
    app.root.querySelector("article")!.click();
    const readings = app.root.querySelector(".parts .readings")!;
    expect(readings.textContent).toBe("ショク、たべる、-ぐい");
    expect([...readings.querySelectorAll(".okurigana")].map((o) => o.textContent)).toEqual(["べる"]);
  });

  test("say when each character is taught and how common it is", async () => {
    const app = await withKanji();
    app.type("東京");
    app.root.querySelector("article")!.click();
    const [first, second] = parts(app.root);
    expect(first).toContain("grade 2");
    expect(first).toContain("#37 by frequency");
    expect(second).toContain("used in names");
    expect(second).not.toContain("frequency");
  });

  test("close on a second click", async () => {
    const app = await withKanji();
    app.type("東京");
    const card = app.root.querySelector("article")!;
    card.click();
    card.click();
    expect(parts(app.root)).toEqual([]);
  });

  test("open from the keyboard", async () => {
    const app = await withKanji();
    app.type("東京");
    const card = app.root.querySelector<HTMLElement>("article")!;
    expect(card.tabIndex).toBe(0);
    card.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(parts(app.root)).toHaveLength(2);
  });

  test("are shown in order with the kana between them", async () => {
    const app = await withKanji();
    app.type("東の京");
    app.root.querySelector("article")!.click();
    expect(parts(app.root).map((p) => p![0])).toEqual(["東", "の", "京"]);
  });

  test("say so when a character is not in the dictionary", async () => {
    const app = await withKanji();
    app.type("東鬱");
    app.root.querySelector("article")!.click();
    expect(parts(app.root)[1]).toContain("No details");
  });
});

describe("the kana of a word", () => {
  const parts = (root: HTMLElement) => [...root.querySelectorAll(".parts li")].map((li) => li.textContent);
  const opened = async (text: string, speak?: (text: string) => void) => {
    const app = await open(undefined, undefined, undefined, undefined, speak);
    app.type(text);
    app.root.querySelector("article")!.click();
    return app;
  };

  test("open on any card, also one without kanji", async () => {
    const app = await opened("ねこ");
    expect(app.root.querySelector("article")!.getAttribute("aria-expanded")).toBe("true");
    const [ne, ko] = parts(app.root);
    expect(ne).toContain("ね");
    expect(ne).toContain("ne");
    expect(ne).toContain("hiragana");
    expect(ko).toContain("ko");
  });

  test("keep a small ya, yu or yo with the kana before it", async () => {
    const app = await opened("きゃく");
    expect(parts(app.root)).toHaveLength(2);
    expect(parts(app.root)[0]).toContain("きゃ");
    expect(parts(app.root)[0]).toContain("kya");
  });

  test("explain the small tsu and the long vowel mark", async () => {
    const app = await opened("ロッコー");
    const [, tsu, , long] = parts(app.root);
    expect(tsu).toContain("katakana");
    expect(tsu).toContain("doubles the next consonant");
    expect(long).toContain("lengthens the vowel before it");
  });

  test("can be listened to one by one", async () => {
    const speak = vi.fn();
    const app = await opened("ねこ", speak);
    app.root.querySelectorAll<HTMLButtonElement>(".parts button.listen")[1]!.click();
    expect(speak).toHaveBeenCalledWith("こ");
  });

  test("leave out what is neither kana nor kanji", async () => {
    const app = await open();
    app.type("2");
    expect(app.root.querySelector("article")!.hasAttribute("aria-expanded")).toBe(false);
  });
});

describe("the forms of a verb or adjective", () => {
  const verb = { ...word("たべる", "動詞"), conjugation: "一段" };
  const noun = word("ねこ");
  const engine2: Engine = { split: (text) => (text === "たべる" ? [verb] : [noun]), lookup: () => [] };
  const forms = (root: HTMLElement) =>
    [...root.querySelectorAll(".forms tr")].map((tr) => [...tr.children].map((c) => c.textContent));

  test("open with the card", async () => {
    const app = await open(async () => engine2);
    app.type("たべる");
    const card = app.root.querySelector("article")!;
    expect(forms(app.root)).toEqual([]);
    card.click();
    expect(forms(app.root)).toEqual([
      ["dictionary", "たべる"],
      ["polite", "たべます"],
      ["negative", "たべない"],
      ["past", "たべた"],
      ["te-form", "たべて"],
    ]);
  });

  test("have more of them folded away below", async () => {
    const app = await open(async () => engine2);
    app.type("たべる");
    app.root.querySelector("article")!.click();
    expect(app.root.querySelector(".more-forms")!.textContent).toContain("たべました");
  });

  test("are not offered for a word that does not change", async () => {
    const app = await open(async () => engine2);
    app.type("ねこ");
    app.root.querySelector("article")!.click();
    expect(forms(app.root)).toEqual([]);
  });

  test("come with the verb that goes along with it, if there is one", async () => {
    const opens = { ...word("開ける", "動詞"), reading: "アケル", conjugation: "一段" };
    const app = await open(async () => ({ split: () => [opens], lookup: () => [] }));
    app.type("開ける");
    app.root.querySelector("article")!.click();
    expect([...app.root.querySelectorAll(".pair td")].map((td) => td.textContent)).toEqual(["窓を開あける", "窓が開あく"]);
  });
});

describe("stroke order", () => {
  const kanji = (char: string) =>
    char === "東" ? { char, meanings: ["east"], on: ["トウ"], kun: [], strokes: 2 } : undefined;
  const strokes = async (char: string) =>
    char === "東" ? { paths: ["M10,20c1,1 2,2 3,3", "M40,50l5,5"], numbers: [[5, 15], [35, 45]] as [number, number][] } : undefined;
  const openWith = async (text: string) => {
    const app = await open(async () => ({ ...engine, kanji, strokes }));
    app.type(text);
    app.root.querySelector("article")!.click();
    await new Promise((resolve) => setTimeout(resolve));
    return app;
  };
  const drawing = (root: HTMLElement) => root.querySelector(".parts svg.strokes");

  test("draws each stroke in turn with its number", async () => {
    const app = await openWith("東");
    const svg = drawing(app.root)!;
    const ink = [...svg.querySelectorAll(".ink path")];
    expect(ink.map((p) => p.getAttribute("d"))).toEqual(["M10,20c1,1 2,2 3,3", "M40,50l5,5"]);
    expect(ink.map((p) => (p as SVGElement).style.getPropertyValue("--i"))).toEqual(["0", "1"]);
    const numbers = [...svg.querySelectorAll(".numbers text")];
    expect(numbers.map((t) => t.textContent)).toEqual(["1", "2"]);
    expect(numbers.map((t) => [t.getAttribute("x"), t.getAttribute("y")])).toEqual([["5", "15"], ["35", "45"]]);
    expect(svg.getAttribute("aria-label")).toBe("Stroke order of 東, 2 strokes");
  });

  test("plays again when clicked, without closing the card", async () => {
    const app = await openWith("東");
    const first = drawing(app.root);
    app.root.querySelector<HTMLButtonElement>(".parts button.draw")!.click();
    expect(drawing(app.root)).not.toBe(first);
    expect(drawing(app.root)).not.toBeNull();
    expect(app.root.querySelector("article")!.getAttribute("aria-expanded")).toBe("true");
  });

  test("can be practised by hand", async () => {
    const app = await openWith("東");
    const write = [...app.root.querySelectorAll<HTMLButtonElement>(".parts button")].find((b) => b.textContent === "Write")!;
    write.click();
    expect(app.root.querySelector(".parts li .writing [role=status]")!.textContent).toBe("Stroke 1 of 2");
    expect(app.root.querySelector("article")!.getAttribute("aria-expanded")).toBe("true");
  });

  test("shows the plain character when there is no stroke data", async () => {
    const app = await openWith("鬱");
    expect(drawing(app.root)).toBeNull();
    expect(app.root.querySelector(".parts .char")!.textContent).toBe("鬱");
  });
});

describe("listening", () => {
  const kanji = () => ({ char: "東", meanings: ["east"], on: ["トウ"], kun: ["ひがし", "あずま."], strokes: 8 });
  const listen = (node: ParentNode) => [...node.querySelectorAll<HTMLButtonElement>("button.listen")];
  const withSpeech = () => {
    const speak = vi.fn();
    const ready = open(async () => ({ ...engine, kanji }), undefined, undefined, undefined, speak);
    return ready.then((app) => ({ ...app, speak }));
  };

  test("reads a word as it is spoken", async () => {
    const app = await withSpeech();
    const said = { ...word("は", "助詞"), reading: "ハ", spoken: "ワ" };
    const speak = vi.fn();
    const special = await open(async () => ({ split: () => [said], lookup: () => [] }), undefined, undefined, undefined, speak);
    special.type("は");
    listen(special.root.querySelector("article")!)[0]!.click();
    expect(speak).toHaveBeenCalledWith("ワ");
    app.type("猫");
    listen(app.root.querySelector("article")!)[0]!.click();
    expect(app.speak).toHaveBeenCalledWith("猫");
  });

  test("reads the whole sentence", async () => {
    const app = await withSpeech();
    app.type("食べ物 猫 。");
    listen(app.root.querySelector(".sentence")!)[0]!.click();
    expect(app.speak).toHaveBeenCalledWith("食べ物 猫 。");
  });

  test("does not open the kanji of the card", async () => {
    const app = await withSpeech();
    app.type("東");
    const card = app.root.querySelector("article")!;
    listen(card)[0]!.click();
    listen(card)[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(card.getAttribute("aria-expanded")).toBe("false");
  });

  test("reads the readings of an opened kanji", async () => {
    const app = await withSpeech();
    app.type("東");
    app.root.querySelector("article")!.click();
    listen(app.root.querySelector(".parts")!)[0]!.click();
    expect(app.speak).toHaveBeenCalledWith("トウ、ひがし、あずま");
    expect(app.root.querySelector("article")!.getAttribute("aria-expanded")).toBe("true");
  });

  test("has no buttons when the device cannot speak", async () => {
    const app = await open();
    app.type("猫");
    expect(listen(app.root)).toEqual([]);
  });

  test("names its buttons for screen readers", async () => {
    const app = await withSpeech();
    app.type("猫");
    expect(listen(app.root).map((b) => b.getAttribute("aria-label"))).toEqual(["Listen to the sentence", "Listen to 猫"]);
  });
});

describe("linking the sentence and the cards", () => {
  const inSentence = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(".original .w")];
  const lit = (root: HTMLElement) => inSentence(root).filter((w) => w.classList.contains("lit")).map((w) => w.textContent);

  test("marks each word of the sentence", async () => {
    const app = await open();
    app.type("食べ物 猫 。");
    expect(inSentence(app.root).map((w) => w.textContent)).toEqual(["食べ物", "猫"]);
  });

  test("lights the word in the sentence while its card is pointed at", async () => {
    const app = await open();
    app.type("食べ物 猫");
    const card = app.root.querySelectorAll("article")[1]!;
    card.dispatchEvent(new Event("mouseenter"));
    expect(lit(app.root)).toEqual(["猫"]);
    card.dispatchEvent(new Event("mouseleave"));
    expect(lit(app.root)).toEqual([]);
  });

  test("lights the word while its card has the keyboard focus", async () => {
    const app = await open();
    app.type("食べ物 猫");
    const card = app.root.querySelectorAll("article")[0]!;
    card.dispatchEvent(new Event("focusin"));
    expect(lit(app.root)).toEqual(["食べ物"]);
    card.dispatchEvent(new Event("focusout"));
    expect(lit(app.root)).toEqual([]);
  });

  test("takes a word clicked in the sentence to its card", async () => {
    const app = await open();
    app.type("食べ物 猫");
    inSentence(app.root)[1]!.click();
    const cards = app.root.querySelectorAll("article");
    expect(cards[1]!.classList.contains("flash")).toBe(true);
    expect(cards[0]!.classList.contains("flash")).toBe(false);
  });
});

describe("the structure of the sentence", () => {
  test("shows each phrase with its role", async () => {
    const said = (surface: string, pos: string, detail: string) => ({ ...word(surface, pos), detail });
    const app = await open(async () => ({
      split: () => [said("猫", "名詞", "一般"), said("が", "助詞", "格助詞"), said("寝る", "動詞", "自立")],
      lookup: () => [],
    }));
    app.type("猫が寝る");
    const shown = [...app.root.querySelectorAll(".sentence .phrase")].map((p) => [
      p.querySelector(".text")!.textContent,
      p.querySelector(".role")?.textContent ?? "",
    ]);
    expect(shown).toEqual([
      ["猫が", "subject"],
      ["寝る", "predicate"],
    ]);
  });

  test("can be practised by putting its particles back", async () => {
    const particle = { ...word("は", "助詞"), detail: "係助詞" };
    const app = await open(async () => ({ ...engine, split: () => [word("猫"), particle, word("好き")] }));
    app.type("猫は好き");
    [...app.root.querySelectorAll("button")].find((b) => b.textContent === "Particles")!.click();
    expect(app.root.querySelector(".sentence .practice .text")!.textContent).toBe("猫＿好き");
    app.type("猫は好き。");
    expect(app.root.querySelector(".practice")).toBeNull();
  });

  test("has one practice open at a time", async () => {
    const said = (surface: string, pos: string, detail: string) => ({ ...word(surface, pos), detail });
    const words = [said("猫", "名詞", "一般"), said("は", "助詞", "係助詞"), said("魚", "名詞", "一般"), said("を", "助詞", "格助詞"), said("食べる", "動詞", "自立")];
    const app = await open(async () => ({ split: () => words, lookup: () => [] }));
    app.type("猫は魚を食べる");
    const press = (name: string) => [...app.root.querySelectorAll("button")].find((b) => b.textContent === name)!.click();
    press("Particles");
    press("Word order");
    expect(app.root.querySelectorAll(".practice")).toHaveLength(1);
    expect(app.root.querySelector(".practice.order")).not.toBeNull();
    expect(app.root.querySelector(".sentence")!.classList.contains("practising")).toBe(true);
    press("Particles");
    expect(app.root.querySelector(".practice.order")).toBeNull();
    press("Particles");
    expect(app.root.querySelector(".sentence")!.classList.contains("practising")).toBe(false);
  });

  test("lights the words and cards of a phrase while it is pointed at", async () => {
    const said = (surface: string, pos: string, detail: string) => ({ ...word(surface, pos), detail });
    const app = await open(async () => ({
      split: () => [said("猫", "名詞", "一般"), said("が", "助詞", "格助詞"), said("寝る", "動詞", "自立")],
      lookup: () => [],
    }));
    app.type("猫が寝る");
    const phrase = app.root.querySelector(".phrase")!;
    const lit = () => [...app.root.querySelectorAll(".original .w.lit")].map((w) => w.textContent);
    const litCards = () => [...app.root.querySelectorAll("article.lit h2")].map((h) => h.textContent);
    phrase.dispatchEvent(new Event("mouseenter"));
    expect(lit()).toEqual(["猫", "が"]);
    expect(litCards()).toEqual(["猫", "が"]);
    phrase.dispatchEvent(new Event("mouseleave"));
    expect(lit()).toEqual([]);
    expect(litCards()).toEqual([]);
  });
});

describe("furigana and the script mix", () => {
  const read = (surface: string, reading: string, pos = "名詞") => ({ ...word(surface, pos), reading });
  const tokyo: Engine = {
    split: () => [read("東京", "トウキョウ"), read("へ", "ヘ", "助詞"), read("。", "。", "記号")],
    lookup: () => [],
  };
  const rubies = (node: Element) => [...node.querySelectorAll("rt")].map((rt) => rt.textContent);

  test("puts readings over the kanji of the sentence and keeps its text", async () => {
    const app = await open(async () => tokyo);
    app.type("東京へ。");
    const original = app.root.querySelector(".original")!;
    expect(rubies(original)).toEqual(["とうきょう"]);
    const clone = original.cloneNode(true) as Element;
    clone.querySelectorAll("rt").forEach((rt) => rt.remove());
    expect(clone.textContent).toBe("東京へ。");
  });

  test("puts readings over the kanji of a card", async () => {
    const app = await open(async () => tokyo);
    app.type("東京へ。");
    expect(rubies(app.root.querySelector("article h2")!)).toEqual(["とうきょう"]);
  });

  test("can be hidden for practice and shown again", async () => {
    const app = await open(async () => tokyo);
    app.type("東京へ。");
    const toggle = [...app.root.querySelectorAll("button")].find((b) => b.textContent === "Furigana")!;
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    toggle.click();
    expect(app.root.classList.contains("no-furigana")).toBe(true);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    app.type("東京へ。 ");
    const again = [...app.root.querySelectorAll("button")].find((b) => b.textContent === "Furigana")!;
    expect(again.getAttribute("aria-pressed")).toBe("false");
    again.click();
    expect(app.root.classList.contains("no-furigana")).toBe(false);
  });

  test("shows how much of the sentence each script makes up", async () => {
    const app = await open(async () => tokyo);
    app.type("東京へ。");
    const legend = app.root.querySelector(".mix figcaption")!.textContent;
    expect(legend).toContain("Kanji 67%");
    expect(legend).toContain("Hiragana 33%");
    expect(legend).not.toContain("Katakana");
    const widths = [...app.root.querySelectorAll<HTMLElement>(".mix .bar span")].map((s) => s.style.width);
    expect(widths).toEqual(["66.7%", "33.3%"]);
  });
});

describe("words made ahead", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const withVoice = async () => {
    const speak = Object.assign(vi.fn(), { prepare: vi.fn() });
    const app = await open(undefined, undefined, undefined, undefined, speak);
    return { ...app, speak };
  };

  test("are the words of the text once typing pauses, those with a meaning of their own first", async () => {
    const app = await withVoice();
    app.type("食べ物 た 猫 。");
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.speak.prepare).toHaveBeenCalledExactlyOnceWith(["食べ物", "猫", "た"]);
  });

  test("are not the words of half-typed text", async () => {
    const app = await withVoice();
    app.type("食");
    await vi.advanceTimersByTimeAsync(200);
    app.type("食べ物");
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.speak.prepare).toHaveBeenCalledExactlyOnceWith(["食べ物"]);
  });

  test("are the words as they are said", async () => {
    const speak = Object.assign(vi.fn(), { prepare: vi.fn() });
    const said = { ...word("は", "助詞"), reading: "ハ", spoken: "ワ" };
    const app = await open(async () => ({ split: () => [said], lookup: () => [] }), undefined, undefined, undefined, speak);
    app.type("は");
    await vi.advanceTimersByTimeAsync(1000);
    expect(speak.prepare).toHaveBeenCalledWith(["ワ"]);
  });
});

describe("recent texts", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const memory = (saved?: string[]): Store & { data: Map<string, string> } => {
    const data = new Map<string, string>(saved ? [["recent", JSON.stringify(saved)]] : []);
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  };
  const withStore = (store: Store) => open(undefined, undefined, undefined, undefined, undefined, store);
  const shown = (root: HTMLElement) => [...root.querySelectorAll(".recent button")].map((b) => b.textContent);
  const pause = () => vi.advanceTimersByTimeAsync(1500);

  test("are listed while the box is empty", async () => {
    const app = await withStore(memory(["猫", "犬"]));
    expect(shown(app.root)).toEqual(["猫", "犬"]);
    app.type("魚");
    expect(shown(app.root)).toEqual([]);
  });

  test("open again when clicked", async () => {
    const app = await withStore(memory(["食べ物 猫"]));
    app.root.querySelector<HTMLButtonElement>(".recent button")!.click();
    expect(app.root.querySelector("textarea")!.value).toBe("食べ物 猫");
    expect(app.cards()).toHaveLength(2);
  });

  test("keep a text once typing pauses, newest first and without repeats", async () => {
    const store = memory(["犬", "猫"]);
    const app = await withStore(store);
    app.type("猫");
    await pause();
    app.type("");
    expect(shown(app.root)).toEqual(["猫", "犬"]);
    expect(JSON.parse(store.data.get("recent")!)).toEqual(["猫", "犬"]);
  });

  test("do not keep half-typed text", async () => {
    const store = memory();
    const app = await withStore(store);
    app.type("食");
    await vi.advanceTimersByTimeAsync(200);
    app.type("食べ物");
    await pause();
    expect(JSON.parse(store.data.get("recent")!)).toEqual(["食べ物"]);
  });

  test("keep at most eight", async () => {
    const store = memory(["1", "2", "3", "4", "5", "6", "7", "8"]);
    const app = await withStore(store);
    app.type("猫");
    await pause();
    expect(JSON.parse(store.data.get("recent")!)).toEqual(["猫", "1", "2", "3", "4", "5", "6", "7"]);
  });

  test("survive a broken store", async () => {
    const store = memory();
    store.data.set("recent", "not json");
    const app = await withStore(store);
    expect(shown(app.root)).toEqual([]);
  });

  test("are not kept without a store", async () => {
    const app = await open();
    expect(app.root.querySelector(".recent")).toBeNull();
  });
});

describe("saved words", () => {
  const memory = (saved?: unknown): Store & { data: Map<string, string> } => {
    const data = new Map<string, string>(saved ? [["saved", JSON.stringify(saved)]] : []);
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  };
  const withStore = (store: Store) => open(undefined, undefined, undefined, undefined, undefined, store);
  const save = (root: HTMLElement, i = 0) => root.querySelectorAll<HTMLButtonElement>("article button.save")[i]!;
  const list = (root: HTMLElement) => [...root.querySelectorAll(".saved li")].map((li) => li.textContent);
  const kept = (store: { data: Map<string, string> }) => JSON.parse(store.data.get("saved") ?? "[]");

  test("are kept with their reading and first meaning, without opening the card", async () => {
    const store = memory();
    const app = await withStore(store);
    app.type("食べ物");
    expect(save(app.root).getAttribute("aria-pressed")).toBe("false");
    save(app.root).click();
    expect(save(app.root).getAttribute("aria-pressed")).toBe("true");
    expect(kept(store)).toEqual([{ surface: "食べ物", reading: "食べ物", romaji: "r-食べ物", meaning: "food" }]);
    expect(app.root.querySelector("article")!.getAttribute("aria-expanded")).toBe("false");
  });

  test("are removed with a second press", async () => {
    const store = memory();
    const app = await withStore(store);
    app.type("食べ物");
    save(app.root).click();
    save(app.root).click();
    expect(kept(store)).toEqual([]);
  });

  test("show as saved on later cards", async () => {
    const app = await withStore(memory([{ surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" }]));
    app.type("猫 犬");
    expect(save(app.root, 0).getAttribute("aria-pressed")).toBe("true");
    expect(save(app.root, 1).getAttribute("aria-pressed")).toBe("false");
  });

  test("are listed under the text box, newest first, also while reading", async () => {
    const store = memory([{ surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" }]);
    const app = await withStore(store);
    app.type("食べ物");
    save(app.root).click();
    const rows = list(app.root);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("食べ物");
    expect(rows[0]).toContain("food");
    expect(rows[1]).toContain("neko");
    expect(app.root.querySelector(".saved summary")!.textContent).toBe("Saved words (2)");
  });

  test("say where a word went when it is saved", async () => {
    const app = await withStore(memory());
    document.body.append(app.root);
    app.type("食べ物");
    save(app.root).click();
    const toast = document.querySelector(".toast")!;
    expect(toast.textContent).toContain("食べ物 saved to Saved words");
    const panel = app.root.querySelector<HTMLDetailsElement>(".saved")!;
    expect(panel.open).toBe(false);
    [...toast.querySelectorAll("button")].find((b) => b.textContent === "Show")!.click();
    expect(panel.open).toBe(true);
    expect(document.querySelector(".toast")).toBeNull();
    app.root.remove();
  });

  test("say nothing when a word is taken out", async () => {
    const app = await withStore(memory([{ surface: "食べ物", reading: "タベモノ", romaji: "tabemono", meaning: "food" }]));
    document.body.append(app.root);
    app.type("食べ物");
    save(app.root).click();
    expect(document.querySelector(".toast")).toBeNull();
    app.root.remove();
  });

  test("can be removed from the list", async () => {
    const store = memory([{ surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" }]);
    const app = await withStore(store);
    app.root.querySelector<HTMLButtonElement>(".saved button.remove")!.click();
    expect(list(app.root)).toEqual([]);
    expect(kept(store)).toEqual([]);
  });

  test("open in the box when clicked", async () => {
    const app = await withStore(memory([{ surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" }]));
    app.root.querySelector<HTMLButtonElement>(".saved button.word")!.click();
    expect(app.root.querySelector("textarea")!.value).toBe("猫");
    expect(app.cards()).toHaveLength(1);
  });

  test("ignore a broken store", async () => {
    const app = await withStore(memory([{ nope: 1 }, "x"]));
    expect(list(app.root)).toEqual([]);
  });

  test("cannot be saved without a store", async () => {
    const app = await open();
    app.type("猫");
    expect(app.root.querySelector("button.save")).toBeNull();
  });
});

describe("exporting saved words", () => {
  test("writes a file that Anki can import", async () => {
    const data = new Map([["saved", JSON.stringify([{ surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat; feline" }])]]);
    const app = await open(undefined, undefined, undefined, undefined, undefined, {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
    });
    let file: Blob | undefined;
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => ((file = blob as Blob), "blob:words"));
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    [...app.root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === "Export")!.click();
    expect(clicked[0]!.download).toBe("kana-lens-words.txt");
    expect(await file!.text()).toBe("#separator:tab\n#html:false\n#columns:Word\tReading\tRomaji\tMeaning\n猫\tねこ\tneko\tcat; feline\n");
    vi.restoreAllMocks();
  });
});

describe("reviewing saved words", () => {
  const cat = { surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" };
  const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };
  const memory = (saved: unknown[]): Store => {
    const data = new Map([["saved", JSON.stringify(saved)]]);
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  };
  const start = async (saved = [cat, dog], speak?: (text: string) => void) => {
    const app = await open(undefined, undefined, undefined, undefined, speak, memory(saved));
    const press = (name: string) =>
      [...app.root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name)!.click();
    const view = () => app.root.querySelector(".review")?.textContent ?? "";
    return { ...app, press, view };
  };

  test("is offered when there are saved words", async () => {
    const app = await start();
    expect([...app.root.querySelectorAll(".saved button")].some((b) => b.textContent === "Review")).toBe(true);
    const none = await start([]);
    expect([...none.root.querySelectorAll(".saved button")].some((b) => b.textContent === "Review")).toBe(false);
  });

  test("shows a word and keeps its answer until asked", async () => {
    const app = await start();
    app.press("Review");
    expect(app.view()).toContain("猫");
    expect(app.view()).not.toContain("cat");
    expect(app.view()).toContain("2 left");
    app.press("Show answer");
    expect(app.view()).toContain("cat");
    expect(app.view()).toContain("neko");
    expect(app.root.querySelector(".review rt")!.textContent).toBe("ねこ");
  });

  test("moves on when the word is known", async () => {
    const app = await start();
    app.press("Review");
    app.press("Show answer");
    app.press("Got it");
    expect(app.view()).toContain("犬");
    expect(app.view()).toContain("1 left");
    expect(app.view()).not.toContain("dog");
  });

  test("asks a missed word again at the end", async () => {
    const app = await start();
    app.press("Review");
    app.press("Show answer");
    app.press("Again");
    expect(app.view()).toContain("犬");
    expect(app.view()).toContain("2 left");
    app.press("Show answer");
    app.press("Got it");
    expect(app.view()).toContain("猫");
  });

  test("ends when every word is known and goes back to the list", async () => {
    const app = await start([cat]);
    app.press("Review");
    app.press("Show answer");
    app.press("Got it");
    expect(app.view()).toContain("All done");
    app.press("Close");
    expect(app.root.querySelector(".review")).toBeNull();
    expect(app.root.querySelectorAll(".saved li")).toHaveLength(1);
  });

  test("can be left at any time", async () => {
    const app = await start();
    app.press("Review");
    app.press("Close");
    expect(app.root.querySelector(".review")).toBeNull();
  });

  test("answers from the keyboard", async () => {
    const app = await start();
    app.press("Review");
    const key = (key: string) =>
      app.root.querySelector(".review")!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    app.press("Show answer");
    key("1");
    expect(app.view()).toContain("犬");
    expect(app.view()).toContain("2 left");
    app.press("Show answer");
    key("2");
    expect(app.view()).toContain("猫");
    expect(app.view()).toContain("1 left");
    key("1");
    expect(app.view()).not.toContain("cat");
    key("Escape");
    expect(app.root.querySelector(".review")).toBeNull();
  });

  test("puts the keyboard on the next button", async () => {
    const app = await start();
    document.body.append(app.root);
    app.press("Review");
    expect(document.activeElement?.textContent).toBe("Show answer");
    app.press("Show answer");
    expect(document.activeElement?.textContent).toBe("Got it");
    app.root.remove();
  });

  test("can read the answer aloud", async () => {
    const speak = vi.fn();
    const app = await start([cat], speak);
    app.press("Review");
    app.press("Show answer");
    app.root.querySelector<HTMLButtonElement>(".review button.listen")!.click();
    expect(speak).toHaveBeenCalledWith("ネコ");
  });
});

describe("spaced review", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const NOW = new Date("2026-12-09T09:00:00Z").getTime();
  const cat = { surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat" };
  const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };
  beforeEach(() => void vi.useFakeTimers({ now: NOW }));
  afterEach(() => void vi.useRealTimers());

  const start = async (saved: unknown[]) => {
    const data = new Map([["saved", JSON.stringify(saved)]]);
    const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    const app = await open(undefined, undefined, undefined, undefined, undefined, store);
    const press = (name: string) =>
      [...app.root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name)!.click();
    const view = () => app.root.querySelector(".review")?.textContent ?? "";
    const kept = (surface: string) => JSON.parse(data.get("saved")!).find((w: { surface: string }) => w.surface === surface);
    return { ...app, press, view, kept };
  };

  test("asks only the words whose day has come, and says how many there are", async () => {
    const app = await start([{ ...cat, box: 2, due: NOW + DAY }, dog]);
    expect(app.root.querySelector(".saved .due")!.textContent).toBe("1 due");
    app.press("Review");
    expect(app.view()).toContain("犬");
    expect(app.view()).toContain("1 left");
  });

  test("puts a known word off for longer each time", async () => {
    const app = await start([cat]);
    app.press("Review");
    app.press("Show answer");
    app.press("Got it");
    expect(app.kept("猫")).toMatchObject({ box: 1, due: NOW + DAY });
    vi.setSystemTime(NOW + DAY);
    app.press("Close");
    app.press("Review");
    app.press("Show answer");
    app.press("Got it");
    expect(app.kept("猫")).toMatchObject({ box: 2, due: NOW + 4 * DAY });
  });

  test("starts a missed word over and asks it again in the same review", async () => {
    const app = await start([{ ...cat, box: 4, due: NOW }]);
    app.press("Review");
    app.press("Show answer");
    app.press("Again");
    expect(app.kept("猫")).toMatchObject({ box: 0, due: NOW });
    expect(app.view()).toContain("1 left");
    app.press("Show answer");
    app.press("Got it");
    expect(app.kept("猫")).toMatchObject({ box: 1, due: NOW + DAY });
  });

  test("says when the next word comes up, and can go over all of them anyway", async () => {
    const app = await start([{ ...cat, box: 1, due: NOW + DAY }, { ...dog, box: 3, due: NOW + 7 * DAY }]);
    expect(app.root.querySelector(".saved .due")!.textContent).toBe("None due");
    app.press("Review");
    expect(app.view()).toContain("Nothing to review now");
    expect(app.view()).toContain("next word comes up tomorrow");
    app.press("Review all");
    expect(app.view()).toContain("猫");
    expect(app.view()).toContain("2 left");
  });

  test("keeps the progress of a word only while it is saved", async () => {
    const app = await start([{ ...cat, box: 3, due: NOW + 7 * DAY }]);
    app.type("猫");
    const save = () => app.root.querySelector<HTMLButtonElement>("article button.save")!;
    save().click();
    save().click();
    expect(app.kept("猫").box).toBeUndefined();
  });
});

describe("the translation of each line", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test("is asked for and shown separately", async () => {
    const app = await open(undefined, async (text) => `en:${text}`);
    app.type("猫\n犬");
    await vi.advanceTimersByTimeAsync(1000);
    const shown = [...app.root.querySelectorAll(".passage .translation")].map((t) => t.textContent);
    expect(shown).toEqual(["en:猫", "en:犬"]);
  });
});

describe("the translation", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const pause = () => vi.advanceTimersByTimeAsync(1000);
  const shown = (root: HTMLElement) => root.querySelector(".translation")?.textContent;

  test("appears under the sentence", async () => {
    const app = await open(undefined, async () => "A cat.");
    app.type("猫。");
    await pause();
    expect(shown(app.root)).toBe("A cat.");
    expect(app.root.querySelector(".sentence .translation")).not.toBeNull();
  });

  test("waits until typing stops", async () => {
    const translate = vi.fn(async () => "x");
    const app = await open(undefined, translate);
    app.type("食");
    await vi.advanceTimersByTimeAsync(100);
    app.type("食べ物");
    await pause();
    expect(translate.mock.calls).toEqual([["食べ物"]]);
  });

  test("leaves the cards usable while the model loads", async () => {
    const app = await open(undefined, () => new Promise(() => {}));
    app.type("猫");
    await pause();
    expect(app.cards()).toHaveLength(1);
    expect(shown(app.root)).toContain("Translating");
  });

  test("leaves the cards usable when the model fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await open(undefined, async () => {
      throw new Error("no memory");
    });
    app.type("猫");
    await pause();
    expect(shown(app.root)).toContain("not available");
    expect(app.cards()).toHaveLength(1);
    vi.restoreAllMocks();
  });

  test("ignores a late answer for old text", async () => {
    const answers: ((value: string) => void)[] = [];
    const app = await open(undefined, () => new Promise((resolve) => void answers.push(resolve)));
    app.type("猫");
    await pause();
    app.type("犬");
    await pause();
    answers[1]("dog");
    answers[0]("cat");
    await pause();
    expect(shown(app.root)).toBe("dog");
  });

  test("is kept when only spaces are added", async () => {
    const translate = vi.fn(async () => "A cat.");
    const app = await open(undefined, translate);
    app.type("猫");
    await pause();
    app.type("猫 ");
    await pause();
    expect(shown(app.root)).toBe("A cat.");
    expect(translate).toHaveBeenCalledTimes(1);
  });

  test("says the first one takes longer only until the model has answered", async () => {
    const app = await open(undefined, async () => "x");
    app.type("猫");
    expect(shown(app.root)).toBe("Translating… (the first one takes longer)");
    await pause();
    app.type("犬");
    expect(shown(app.root)).toBe("Translating…");
  });

  test("shows a translation it already knows at once", async () => {
    const translate = Object.assign(vi.fn(async () => "x"), { known: (text: string) => (text === "猫" ? "A cat." : undefined) });
    const app = await open(undefined, translate);
    app.type("猫");
    expect(shown(app.root)).toBe("A cat.");
    await pause();
    expect(shown(app.root)).toBe("A cat.");
    expect(translate).not.toHaveBeenCalled();
  });

  test("is not requested for empty text", async () => {
    const translate = vi.fn(async () => "x");
    const app = await open(undefined, translate);
    app.type("猫");
    app.type("");
    await pause();
    expect(translate).not.toHaveBeenCalled();
  });
});

describe("scanning with the camera", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  type Reading = Found[] | Promise<Found[]>;
  const button = (root: HTMLElement, name: string) =>
    [...root.querySelectorAll("button")].find((b) => b.textContent === name);
  const message = (root: HTMLElement) => root.querySelector(".photo-status")!.textContent;
  const text = (root: HTMLElement) => root.querySelector("textarea")!.value;
  const live = (root: HTMLElement) => !root.querySelector<HTMLElement>(".viewfinder")!.hidden;
  const numbers = (root: HTMLElement) => [...root.querySelectorAll(".boxes .box text")].map((t) => t.textContent);
  const box = (left: number) => ({ left, top: 10, right: left + 100, bottom: 40 });
  const next = () => vi.advanceTimersByTimeAsync(400);

  const camera = () => {
    const stop = vi.fn();
    const open: OpenCamera = async () => ({ shoot: async () => new Blob(), stop });
    return { open, stop };
  };
  // Each reading of the camera gives the next answer; the last one is repeated.
  async function scanning(answers: Reading[], device = camera()) {
    let i = 0;
    const readPhoto = vi.fn(() => {
      const answer = answers[Math.min(i++, answers.length - 1)]!;
      return answer instanceof Promise ? answer : Promise.resolve(answer);
    });
    const app = await open(undefined, undefined, readPhoto, device.open);
    // Opens the camera and lets it read twice, as a text is shown once two readings found it.
    const start = async () => {
      button(app.root, "Scan with camera")!.click();
      await vi.advanceTimersByTimeAsync(0);
      await next();
    };
    return { ...app, readPhoto, device, start };
  }

  test("is offered once the dictionary is ready", async () => {
    const root = document.createElement("div");
    void startApp(root, () => new Promise(() => {}), { readPhoto: async () => [], openCamera: camera().open });
    expect(button(root, "Scan with camera")!.disabled).toBe(true);
    const app = await scanning([[]]);
    expect(button(app.root, "Scan with camera")!.disabled).toBe(false);
  });

  test("comes before the text box", async () => {
    const app = await scanning([[]]);
    expect(app.root.querySelector("button, textarea")!.textContent).toBe("Scan with camera");
  });

  test("reads what is in view as it goes, without a capture button", async () => {
    const app = await scanning([[{ text: "猫 \n| \n", box: box(0) }]]);
    await app.start();
    expect(button(app.root, "Capture")).toBeUndefined();
    expect(text(app.root)).toBe("猫");
    expect(app.cards()).toHaveLength(1);
    expect(live(app.root)).toBe(true);
  });

  test("puts each text found on its own line and numbers its box", async () => {
    const app = await scanning([[{ text: "猫", box: box(0) }, { text: "Exit", box: box(200) }, { text: "お 知ら せ\n平日", box: box(400) }]]);
    await app.start();
    expect(text(app.root)).toBe("猫\nお知らせ平日");
    expect(app.root.querySelectorAll(".passage")).toHaveLength(2);
    expect(numbers(app.root)).toEqual(["1", "2"]);
    const rects = [...app.root.querySelectorAll(".boxes .box > rect:first-child")];
    expect(rects.map((r) => [r.getAttribute("x"), r.getAttribute("width")])).toEqual([["0", "100"], ["400", "100"]]);
  });

  test("takes a tapped box to its cards", async () => {
    const app = await scanning([[{ text: "猫", box: box(0) }, { text: "犬", box: box(200) }]]);
    await app.start();
    const scrolled: Element[] = [];
    const passages = [...app.root.querySelectorAll<HTMLElement>(".passage")];
    passages.forEach((p) => (p.scrollIntoView = function (this: Element) { scrolled.push(this); }));
    app.root.querySelectorAll(".boxes .box")[1]!.dispatchEvent(new Event("click"));
    expect(scrolled).toEqual([passages[1]]);
  });

  test("keeps reading, and changes the cards once most of the last readings agree", async () => {
    const cat = [{ text: "猫", box: box(0) }];
    const dog = [{ text: "犬", box: box(0) }];
    const bird = [{ text: "鳥", box: box(0) }];
    const app = await scanning([cat, cat, dog, bird, bird]);
    // One reading each step: they come 300 ms apart.
    const reading = () => vi.advanceTimersByTimeAsync(300);
    await app.start();
    expect(app.readPhoto).toHaveBeenCalledTimes(2);
    expect(text(app.root)).toBe("猫");
    await reading();
    expect(numbers(app.root)).toEqual(["1"]);
    expect(text(app.root)).toBe("猫");
    await reading();
    expect(text(app.root)).toBe("猫");
    await reading();
    expect(app.readPhoto).toHaveBeenCalledTimes(5);
    expect(text(app.root)).toBe("鳥");
  });

  test("keeps the last texts when the camera looks away", async () => {
    const app = await scanning([[{ text: "猫", box: box(0) }], [{ text: "猫", box: box(0) }], []]);
    await app.start();
    await next();
    expect(numbers(app.root)).toEqual(["1"]);
    for (let i = 0; i < 3; i++) await next();
    expect(text(app.root)).toBe("猫");
    expect(numbers(app.root)).toEqual([]);
    expect(message(app.root)).toContain("Point the camera at Japanese text");
  });

  test("keeps the typed text until Japanese is found", async () => {
    const app = await scanning([[{ text: "Exit", box: box(0) }]]);
    app.type("犬");
    await app.start();
    await next();
    expect(text(app.root)).toBe("犬");
  });

  test("can be paused and resumed", async () => {
    const app = await scanning([[{ text: "猫", box: box(0) }]]);
    await app.start();
    button(app.root, "Pause")!.click();
    const calls = app.readPhoto.mock.calls.length;
    await next();
    await next();
    expect(app.readPhoto.mock.calls.length).toBe(calls);
    expect(numbers(app.root)).toEqual(["1"]);
    button(app.root, "Resume")!.click();
    await next();
    expect(app.readPhoto.mock.calls.length).toBeGreaterThan(calls);
  });

  test("stops reading and turns the camera off when closed", async () => {
    const app = await scanning([[{ text: "猫", box: box(0) }]]);
    await app.start();
    button(app.root, "Close")!.click();
    const calls = app.readPhoto.mock.calls.length;
    await next();
    expect(app.readPhoto.mock.calls.length).toBe(calls);
    expect(app.device.stop).toHaveBeenCalled();
    expect(live(app.root)).toBe(false);
    expect(text(app.root)).toBe("猫");
  });

  test("drops a reading that ends after the camera was closed", async () => {
    let answer = (_: Found[]) => {};
    const app = await scanning([new Promise<Found[]>((resolve) => (answer = resolve))]);
    await app.start();
    button(app.root, "Close")!.click();
    answer([{ text: "猫" }]);
    await next();
    expect(text(app.root)).toBe("");
  });

  test("turns off a camera that starts after being closed", async () => {
    const stop = vi.fn();
    let ready = () => {};
    const slow: OpenCamera = () => new Promise((resolve) => (ready = () => resolve({ shoot: async () => new Blob(), stop })));
    const app = await scanning([[]], { open: slow, stop });
    button(app.root, "Scan with camera")!.click();
    button(app.root, "Close")!.click();
    ready();
    await next();
    expect(stop).toHaveBeenCalled();
  });

  test("says so when there is no camera", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const denied: OpenCamera = async () => {
      throw new Error("denied");
    };
    const app = await scanning([[]], { open: denied, stop: vi.fn() });
    await app.start();
    expect(message(app.root)).toContain("Could not open the camera");
    expect(live(app.root)).toBe(false);
    vi.restoreAllMocks();
  });

  test("tries again after a failed reading", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await scanning([Promise.reject(new Error("bad image")), [{ text: "猫", box: box(0) }]]);
    await app.start();
    expect(message(app.root)).toContain("Could not read");
    await vi.advanceTimersByTimeAsync(1500);
    expect(text(app.root)).toBe("猫");
    expect(message(app.root)).toBe("");
    vi.restoreAllMocks();
  });
});

describe("translating into Japanese", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const pause = () => vi.advanceTimersByTimeAsync(1000);
  const choices = (root: HTMLElement) => [...root.querySelectorAll(".from button")].map((b) => b.textContent);
  const choose = (root: HTMLElement, name: string) =>
    [...root.querySelectorAll<HTMLButtonElement>(".from button")].find((b) => b.textContent === name)!.click();
  const chosen = (root: HTMLElement) => root.querySelector(".from [aria-pressed=true]")?.textContent;

  async function withTranslators(
    en: (text: string) => Promise<string>,
    tr = en,
    readPhoto?: ReadPhoto,
    store?: Store,
    { find, lookup = engine.lookup, toEnglish }: { find?: Engine["find"]; lookup?: Engine["lookup"]; toEnglish?: (text: string) => Promise<string> } = {},
  ) {
    const root = document.createElement("div");
    const camera: OpenCamera = async () => ({ shoot: async () => new Blob(), stop: () => {} });
    await startApp(root, async () => ({ ...engine, find, lookup }), { toJapanese: { en, tr }, toEnglish, readPhoto, openCamera: camera, store });
    const type = (text: string) => {
      const input = root.querySelector("textarea")!;
      input.value = text;
      input.dispatchEvent(new Event("input"));
    };
    const cards = () => [...root.querySelectorAll("article")];
    return { root, type, cards };
  }

  test("is not offered without a translator into Japanese", async () => {
    const app = await open();
    expect(app.root.querySelector(".from")).toBeNull();
  });

  test("offers Japanese, English and Turkish, starting with Japanese", async () => {
    const app = await withTranslators(async () => "");
    expect(choices(app.root)).toEqual(["日本語", "English", "Türkçe"]);
    expect(chosen(app.root)).toBe("日本語");
  });

  test("turns English into Japanese and reads the result", async () => {
    const en = vi.fn(async () => "猫 好き");
    const app = await withTranslators(en);
    choose(app.root, "English");
    expect(app.root.querySelector("textarea")!.placeholder).toContain("English");
    app.type("I like cats");
    expect(app.cards()).toHaveLength(0);
    await pause();
    expect(en).toHaveBeenCalledWith("I like cats");
    expect(app.cards()).toHaveLength(2);
    expect(app.root.querySelector(".sentence")!.textContent).toContain("猫");
  });

  test("uses the Turkish translator for Turkish", async () => {
    const en = vi.fn(async () => "犬");
    const tr = vi.fn(async () => "猫");
    const app = await withTranslators(en, tr);
    choose(app.root, "Türkçe");
    app.type("kedi");
    await pause();
    expect(tr).toHaveBeenCalledWith("kedi");
    expect(en).not.toHaveBeenCalled();
    expect(app.cards()).toHaveLength(1);
  });

  test("waits until typing stops", async () => {
    const en = vi.fn(async () => "猫");
    const app = await withTranslators(en);
    choose(app.root, "English");
    app.type("c");
    await vi.advanceTimersByTimeAsync(100);
    app.type("cat");
    await pause();
    expect(en.mock.calls).toEqual([["cat"]]);
  });

  test("ignores a late answer for old text", async () => {
    const answers: ((value: string) => void)[] = [];
    const app = await withTranslators(() => new Promise((resolve) => void answers.push(resolve)));
    choose(app.root, "English");
    app.type("cat");
    await pause();
    app.type("dog");
    await pause();
    answers[1]("犬");
    answers[0]("猫");
    await pause();
    expect(app.root.querySelector(".sentence")!.textContent).toContain("犬");
    expect(app.root.querySelector(".sentence")!.textContent).not.toContain("猫");
  });

  const cat = { kanji: ["猫"], kana: ["ねこ"], meanings: ["cat (esp. the domestic cat)", "shamisen"] };
  const find = (english: string) => (english.trim() === "cat" ? [cat] : []);
  const found = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>(".found button")];

  test("lists a word as it is mostly written, in kana when its kanji are hardly used", async () => {
    const where = { kanji: ["何処"], kana: ["どこ"], meanings: ["where"], inKana: "always" as const };
    const app = await withTranslators(async () => "どこ", undefined, undefined, undefined, { find: () => [where] });
    choose(app.root, "English");
    app.type("where");
    await pause();
    const [button] = found(app.root);
    expect(button!.querySelector(".word")!.textContent).toBe("どこ");
    expect(button!.querySelector(".kana")!.textContent).toBe("");
  });

  test("lists a word with its kanji when its kana would open another word", async () => {
    const spider = { kanji: ["蜘蛛"], kana: ["くも"], meanings: ["spider"], inKana: "mostly" as const };
    const cloud = { kanji: ["雲"], kana: ["くも"], meanings: ["cloud"] };
    const lookup = () => [cloud, spider];
    const app = await withTranslators(async () => "蜘蛛", undefined, undefined, undefined, { find: () => [spider], lookup });
    choose(app.root, "English");
    app.type("spider");
    await pause();
    const [button] = found(app.root);
    expect(button!.querySelector(".word")!.textContent).toBe("蜘蛛");
    expect(button!.querySelector(".kana")!.textContent).toBe("くも");
  });

  test("lists Japanese words for an English word", async () => {
    const app = await withTranslators(async () => "猫", undefined, undefined, undefined, { find });
    choose(app.root, "English");
    app.type("cat");
    await pause();
    expect(app.root.querySelector(".found .label")!.textContent).toBe("Japanese words for “cat”");
    const [first] = found(app.root);
    expect(first!.textContent).toContain("猫");
    expect(first!.textContent).toContain("ねこ");
    expect(first!.textContent).toContain("cat (esp. the domestic cat)");
    first!.click();
    expect(chosen(app.root)).toBe("日本語");
    expect(app.root.querySelector("textarea")!.value).toBe("猫");
    expect(found(app.root)).toEqual([]);
    expect(app.cards()).toHaveLength(1);
  });

  test("looks a Turkish word up through English", async () => {
    const toEnglish = vi.fn(async () => "cat");
    const app = await withTranslators(async () => "猫", undefined, undefined, undefined, { find, toEnglish });
    choose(app.root, "Türkçe");
    app.type("kedi");
    await pause();
    expect(toEnglish).toHaveBeenCalledWith("kedi");
    expect(found(app.root)[0]!.textContent).toContain("猫");
  });

  test("still lists words when the sentence translation fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await withTranslators(async () => Promise.reject(new Error("offline")), undefined, undefined, undefined, { find });
    choose(app.root, "English");
    app.type("cat");
    await pause();
    expect(found(app.root)).toHaveLength(1);
    vi.restoreAllMocks();
  });

  test("says so when the translation gives back no Japanese", async () => {
    const app = await withTranslators(async () => "cat");
    choose(app.root, "English");
    app.type("cat");
    await pause();
    expect(app.root.querySelector("[role=status]")!.textContent).toContain("No Japanese translation");
    expect(app.cards()).toHaveLength(0);
  });

  const failing = (reason: Reason) => async () => {
    throw new TranslationError(reason, reason);
  };

  test("says why the translation could not be made", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const messages: Record<Reason, string> = { offline: "No internet connection", busy: "busy", failed: "not available" };
    for (const [reason, message] of Object.entries(messages)) {
      const app = await withTranslators(failing(reason as Reason));
      choose(app.root, "English");
      app.type("cat");
      await pause();
      expect(app.root.querySelector("[role=status]")!.textContent).toContain(message);
    }
    vi.restoreAllMocks();
  });

  test("says so when the translation fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await withTranslators(async () => {
      throw new Error("offline");
    });
    choose(app.root, "English");
    app.type("cat");
    await pause();
    expect(app.root.querySelector("[role=status]")!.textContent).toContain("not available");
    expect(app.cards()).toHaveLength(0);
    vi.restoreAllMocks();
  });

  test("reads the box as Japanese again when Japanese is chosen", async () => {
    const app = await withTranslators(async () => "猫 好き");
    choose(app.root, "English");
    app.type("食べ物");
    choose(app.root, "日本語");
    expect(app.cards()).toHaveLength(1);
  });

  test("switches back to Japanese for a scanned text", async () => {
    const en = vi.fn(async () => "x");
    const app = await withTranslators(en, en, async () => [{ text: "猫" }]);
    choose(app.root, "English");
    [...app.root.querySelectorAll("button")].find((b) => b.textContent === "Scan with camera")!.click();
    await pause();
    expect(chosen(app.root)).toBe("日本語");
    expect(en).not.toHaveBeenCalled();
    expect(app.cards()).toHaveLength(1);
  });

  test("keeps the Japanese text among the recent texts", async () => {
    const data = new Map<string, string>();
    const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    const app = await withTranslators(async () => "猫 好き", undefined, undefined, store);
    choose(app.root, "English");
    app.type("I like cats");
    await pause();
    await pause();
    expect(JSON.parse(data.get("recent")!)).toEqual(["猫 好き"]);
  });
});

describe("backing up saved words", () => {
  const cat = { surface: "猫", reading: "ネコ", romaji: "neko", meaning: "cat", box: 2, due: 1_800_000_000_000 };
  const dog = { surface: "犬", reading: "イヌ", romaji: "inu", meaning: "dog" };

  const start = async (saved: unknown[]) => {
    const data = new Map([["saved", JSON.stringify(saved)]]);
    const store: Store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    const files: { name: string; text: string; type: string }[] = [];
    const root = document.createElement("div");
    document.body.append(root);
    await startApp(root, async () => engine, { store, saveFile: async (name, text, type) => void files.push({ name, text, type }) });
    const press = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>(".saved button")].find((b) => b.textContent === name)!.click();
    const kept = () => JSON.parse(data.get("saved")!);
    // Hands the page a file as if it had been picked.
    const pick = async (text: string) => {
      const input = root.querySelector<HTMLInputElement>(".saved input[type=file]")!;
      Object.defineProperty(input, "files", { value: [new File([text], "backup.json")], configurable: true });
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() => expect(document.querySelector(".toast")).not.toBeNull());
      return document.querySelector(".toast")!.textContent;
    };
    return { root, press, files, kept, pick };
  };

  afterEach(() => {
    document.body.replaceChildren();
  });

  test("writes the words and how well each is known to a file", async () => {
    const app = await start([cat, dog]);
    app.press("Back up");
    expect(app.files[0]!.name).toBe("kana-lens-backup.json");
    expect(app.files[0]!.type).toBe("application/json");
    expect(JSON.parse(app.files[0]!.text)).toEqual({ kanaLens: 1, saved: [cat, dog] });
  });

  test("exports the Anki file the same way", async () => {
    const app = await start([dog]);
    app.press("Export");
    expect(app.files[0]!.name).toBe("kana-lens-words.txt");
    expect(app.files[0]!.text).toContain("犬\tいぬ\tinu\tdog");
  });

  test("can be restored on a new device, where nothing is saved yet", async () => {
    const app = await start([]);
    expect(app.root.querySelector<HTMLElement>(".saved")!.hidden).toBe(false);
    expect(app.root.querySelector(".saved")!.textContent).toContain("Saved words (0)");
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [cat, dog] }))).toContain("2 words restored");
    expect(app.kept()).toEqual([cat, dog]);
    expect(app.root.querySelectorAll(".saved li")).toHaveLength(2);
  });

  test("adds only the words that are missing and leaves the others as they are", async () => {
    const known = { ...dog, box: 5, due: 1_900_000_000_000 };
    const app = await start([known]);
    expect(await app.pick(JSON.stringify({ kanaLens: 1, saved: [cat, dog] }))).toContain("1 word restored");
    expect(app.kept()).toEqual([known, cat]);
  });

  test("turns down a file that is not a backup", async () => {
    const app = await start([dog]);
    expect(await app.pick("#separator:tab")).toContain("not a Kana Lens backup");
    expect(app.kept()).toEqual([dog]);
  });
});

describe("romaji in the Japanese box", () => {
  const cat = { kanji: ["猫"], kana: ["ねこ"], meanings: ["cat"] };
  const withCat: Engine = { ...engine, lookup: (w) => (w.base === "ねこ" ? [cat] : []) };
  const offered = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>(".found button")];

  test("offers the kana and the words it can mean, in place of cards", async () => {
    const app = await open(async () => withCat);
    app.type("neko");
    expect(offered(app.root).map((b) => b.textContent)).toEqual(["猫ねこcat", "ねこas typed, in kana"]);
    expect(app.cards()).toEqual([]);
  });

  test("reads the word that is chosen", async () => {
    const app = await open(async () => withCat);
    app.type("neko");
    offered(app.root)[0]!.click();
    expect(app.root.querySelector("textarea")!.value).toBe("猫");
    expect(app.cards()).toHaveLength(1);
    expect(offered(app.root)).toEqual([]);
  });

  test("leaves other text as it was", async () => {
    const app = await open(async () => withCat);
    app.type("hello");
    expect(offered(app.root)).toEqual([]);
    expect(app.cards()).toHaveLength(1);
  });
});
