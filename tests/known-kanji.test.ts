// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { startApp, type Store } from "../src/app";
import { knownKanji } from "../src/known-kanji";
import type { Word } from "../src/words";

const word = (surface: string, reading: string): Word => ({ surface, base: surface, reading, romaji: "", pos: "名詞" });
const newStore = (data: Record<string, string> = {}): Store => {
  const kept = new Map(Object.entries(data));
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
};

describe("the known kanji", () => {
  test("are the same for all who ask about one store", () => {
    const store = newStore();
    knownKanji(store).toggle("日");
    expect(knownKanji(store).has("日")).toBe(true);
    expect(store.getItem("known-kanji")).toBe("日");
    knownKanji(store).toggle("日");
    expect(knownKanji(store).some()).toBe(false);
  });

  test("are kept until the page closes where nothing can be stored", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const known = knownKanji({ getItem: () => null, setItem: () => { throw new Error("full"); } });
    known.toggle("日");
    expect(known.has("日")).toBe(true);
  });
});

describe("furigana over new kanji only", () => {
  async function open(store = newStore({ "known-kanji": "日本人" })) {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const words = [word("日本", "ニホン"), word("日々", "ヒビ"), word("図書", "トショ"), word("本館", "ホンカン")];
    await startApp(root, async () => ({ split: () => words, lookup: () => [] }), { store });
    const type = async () => {
      const input = root.querySelector("textarea")!;
      input.value = "日本日々図書本館";
      input.dispatchEvent(new Event("input"));
      await new Promise((resolve) => setTimeout(resolve));
    };
    await type();
    const hidden = () => [...root.querySelectorAll(".original ruby.known")].map((ruby) => ruby.firstChild!.textContent);
    const toggle = () => root.querySelector<HTMLButtonElement>("[data-only-new]")!;
    return { root, store, type, hidden, toggle };
  }

  test("leaves out what is written with known kanji alone", async () => {
    const { root, hidden, toggle, store } = await open();
    expect(hidden()).toEqual(["日本", "日々"]);
    expect(root.classList.contains("only-new")).toBe(false);
    toggle().click();
    expect(root.classList.contains("only-new")).toBe(true);
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    expect((await open(store)).toggle().getAttribute("aria-pressed")).toBe("true");
  });

  test("is offered once a kanji is known", async () => {
    const { root, toggle, hidden } = await open(newStore());
    expect(toggle().hidden).toBe(true);
    root.querySelectorAll<HTMLElement>("article")[0]!.click();
    root.querySelectorAll<HTMLButtonElement>(".known-toggle").forEach((button) => button.click());
    expect(toggle().hidden).toBe(false);
    expect(hidden()).toEqual(["日本", "日々"]);
    // The card stays open under the button.
    expect(root.querySelector(".more")).not.toBeNull();
    expect(root.querySelector(".known-toggle")!.getAttribute("aria-pressed")).toBe("true");
  });
});
