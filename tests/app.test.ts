// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { startApp, type Engine } from "../src/app";
import type { OpenCamera } from "../src/camera";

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
  readPhoto?: (photo: Blob) => Promise<string>,
  camera?: OpenCamera,
) {
  const root = document.createElement("div");
  await startApp(root, load, translate, readPhoto, camera);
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

describe("the whole sentence", () => {
  test("is shown with its romaji above the word cards", async () => {
    const app = await open();
    app.type("食べ物 猫 。");
    const sentence = app.root.querySelector(".sentence")!;
    expect(sentence.textContent).toContain("食べ物 猫 。");
    expect(sentence.textContent).toContain("r-食べ物 r-猫");
    expect(sentence.textContent).not.toContain("r-。");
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
  const button = (root: HTMLElement, name: string) =>
    [...root.querySelectorAll("button")].find((b) => b.textContent === name)!;
  const message = (root: HTMLElement) => root.querySelector(".photo-status")!.textContent;
  const text = (root: HTMLElement) => root.querySelector("textarea")!.value;
  const live = (root: HTMLElement) => !root.querySelector<HTMLElement>(".viewfinder")!.hidden;
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  const camera = () => {
    const stop = vi.fn();
    const open: OpenCamera = async () => ({ shoot: async () => new Blob(), stop });
    return { open, stop };
  };
  const withReader = (readPhoto: (photo: Blob) => Promise<string>, open_ = camera().open) =>
    open(undefined, undefined, readPhoto, open_);
  const scan = async (root: HTMLElement) => {
    button(root, "Scan with camera").click();
    await settle();
    button(root, "Capture").click();
    await settle();
  };

  test("is offered once the dictionary is ready", async () => {
    const root = document.createElement("div");
    void startApp(root, () => new Promise(() => {}), undefined, async () => "", camera().open);
    expect(button(root, "Scan with camera").disabled).toBe(true);
    const app = await withReader(async () => "");
    expect(button(app.root, "Scan with camera").disabled).toBe(false);
    expect(app.root.querySelector("input[type=file]")).toBeNull();
  });

  test("comes before the text box", async () => {
    const app = await withReader(async () => "");
    const first = app.root.querySelector("button, textarea")!;
    expect(first.textContent).toBe("Scan with camera");
  });

  test("puts the cleaned text in the box and turns the camera off", async () => {
    const device = camera();
    const app = await withReader(async () => "猫 \n| \n", device.open);
    await scan(app.root);
    expect(text(app.root)).toBe("猫");
    expect(app.cards()).toHaveLength(1);
    expect(message(app.root)).toBe("");
    expect(device.stop).toHaveBeenCalled();
    expect(live(app.root)).toBe(false);
  });

  test("can be closed without taking a picture", async () => {
    const device = camera();
    const app = await withReader(async () => "猫", device.open);
    button(app.root, "Scan with camera").click();
    await settle();
    expect(live(app.root)).toBe(true);
    button(app.root, "Close").click();
    expect(device.stop).toHaveBeenCalled();
    expect(live(app.root)).toBe(false);
  });

  test("turns off a camera that starts after being closed", async () => {
    const stop = vi.fn();
    let ready = () => {};
    const app = await withReader(
      async () => "",
      () => new Promise((resolve) => (ready = () => resolve({ shoot: async () => new Blob(), stop }))),
    );
    button(app.root, "Scan with camera").click();
    button(app.root, "Close").click();
    ready();
    await settle();
    expect(stop).toHaveBeenCalled();
  });

  test("says so when there is no camera", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await withReader(
      async () => "",
      async () => {
        throw new Error("denied");
      },
    );
    button(app.root, "Scan with camera").click();
    await settle();
    expect(message(app.root)).toContain("Could not open the camera");
    expect(live(app.root)).toBe(false);
    vi.restoreAllMocks();
  });

  test("says that it is reading", async () => {
    const app = await withReader(() => new Promise(() => {}));
    await scan(app.root);
    expect(message(app.root)).toContain("Reading");
  });

  test.each([
    ["no text is found", async () => " | ", "No text found"],
    [
      "reading fails",
      async () => {
        throw new Error("bad image");
      },
      "Could not read",
    ],
  ])("keeps the typed text when %s", async (_, readPhoto, expected) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await withReader(readPhoto);
    app.type("犬");
    await scan(app.root);
    expect(message(app.root)).toContain(expected);
    expect(text(app.root)).toBe("犬");
    expect(app.cards()).toHaveLength(1);
    vi.restoreAllMocks();
  });

  test("uses only the newest picture", async () => {
    const answers: ((value: string) => void)[] = [];
    const app = await withReader(() => new Promise((resolve) => void answers.push(resolve)));
    await scan(app.root);
    await scan(app.root);
    answers[1]("犬");
    answers[0]("猫");
    await settle();
    expect(text(app.root)).toBe("犬");
  });
});
