// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { startApp, type Engine } from "../src/app";
import { nativeSource, type LiveText } from "../src/scanner";

const engine: Engine = {
  split: (text) => text.split(" ").filter(Boolean).map((t) => ({ surface: t, base: t, reading: t, romaji: t, pos: "名詞" })),
  lookup: () => [],
};

// A stand-in for LiveTextPlugin.java that remembers what it was asked and can send readings.
function fakeLive() {
  const listeners = new Map<string, (data: never) => void>();
  const live = {
    start: vi.fn(async () => {}),
    place: vi.fn(async () => {}),
    mark: vi.fn(async (_: { boxes: unknown[] }) => {}),
    pause: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    addListener: vi.fn(async (event: string, listener: (data: never) => void) => {
      listeners.set(event, listener);
      return { remove: async () => void listeners.delete(event) };
    }),
  };
  const send = (event: string, data: unknown) => listeners.get(event)?.(data as never);
  return { live, send, listeners };
}

async function scanning(fake = fakeLive()) {
  const root = document.createElement("div");
  document.body.append(root);
  await startApp(root, async () => engine, { live: nativeSource(fake.live as unknown as LiveText) });
  const press = (name: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === name)!.click();
  press("Scan with camera");
  await new Promise((resolve) => setTimeout(resolve));
  const text = () => root.querySelector("textarea")!.value;
  // A text is shown once two readings found it.
  const see = (blocks: unknown[]) => [1, 2].forEach(() => fake.send("texts", { blocks }));
  return { root, press, text, see, ...fake };
}

const block = (text: string, left: number) => ({ text, left, top: 10, right: left + 50, bottom: 30 });

describe("the phone's live camera", () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.body.style.paddingTop = "";
  });

  test("is shown over the place kept for it, in CSS pixels", async () => {
    const app = await scanning();
    const place = app.live.start.mock.calls[0]![0 as never] as Record<string, number>;
    expect(Object.keys(place).sort()).toEqual(["height", "left", "top", "viewport", "width"]);
    expect(place.viewport).toBe(window.innerWidth);
    expect(app.root.querySelector(".viewfinder")!.classList.contains("fixed")).toBe(true);
  });

  test("marks only the Japanese texts it reads, in order", async () => {
    const app = await scanning();
    app.see([block("猫", 0), block("EXIT", 100), block("犬", 200)]);
    expect(app.text()).toBe("猫\n犬");
    expect(app.live.mark).toHaveBeenLastCalledWith({
      boxes: [
        { left: 0, top: 10, right: 50, bottom: 30 },
        { left: 200, top: 10, right: 250, bottom: 30 },
      ],
    });
  });

  // ML Kit hands over each block with its words, each word with its own box.
  const word = (text: string, left: number, top: number, right: number, bottom: number) => ({ text, left, top, right, bottom });

  test("boxes only the Japanese words of a block that mixes in English", async () => {
    const app = await scanning();
    const exit = { ...block("出口\nEXIT", 0), bottom: 80, words: [word("出口", 0, 10, 40, 30), word("EXIT", 0, 50, 60, 80)] };
    app.see([exit]);
    expect(app.text()).toBe("出口");
    expect(app.live.mark).toHaveBeenLastCalledWith({ boxes: [{ left: 0, top: 10, right: 40, bottom: 30 }] });
  });

  test("does not take a word mostly in Latin letters for Japanese", async () => {
    const app = await scanning();
    const sign = { ...block("Tokyoの\n猫", 0), words: [word("Tokyoの", 0, 10, 50, 20), word("猫", 0, 25, 20, 30)] };
    app.see([sign, { ...block("Tokyoの", 100), words: [word("Tokyoの", 100, 10, 150, 30)] }]);
    expect(app.text()).toBe("猫");
    expect(app.live.mark).toHaveBeenLastCalledWith({ boxes: [{ left: 0, top: 25, right: 20, bottom: 30 }] });
  });

  test("keeps the times and dates written with the Japanese", async () => {
    const app = await scanning();
    const hours = { ...block("10:00から OPEN", 0), words: [word("10:00", 0, 10, 30, 30), word("から", 32, 10, 50, 30), word("OPEN", 60, 10, 90, 30)] };
    app.see([hours]);
    expect(app.text()).toBe("10:00から");
    expect(app.live.mark).toHaveBeenLastCalledWith({ boxes: [{ left: 0, top: 10, right: 50, bottom: 30 }] });
  });

  test("takes a tapped box to its cards", async () => {
    const app = await scanning();
    app.see([block("猫", 0), block("犬", 200)]);
    const scrolled: Element[] = [];
    const passages = [...app.root.querySelectorAll<HTMLElement>(".passage")];
    passages.forEach((p) => (p.scrollIntoView = function (this: Element) { scrolled.push(this); }));
    app.send("tap", { index: 1 });
    expect(scrolled).toEqual([passages[1]]);
  });

  test("pauses, resumes and stops the camera", async () => {
    const app = await scanning();
    app.press("Pause");
    expect(app.live.pause).toHaveBeenCalled();
    app.press("Resume");
    expect(app.live.resume).toHaveBeenCalled();
    app.press("Close");
    await new Promise((resolve) => setTimeout(resolve));
    expect(app.live.stop).toHaveBeenCalled();
    expect(app.listeners.size).toBe(0);
    expect(document.body.style.paddingTop).toBe("");
  });

  test("ignores readings that come after it was closed", async () => {
    const app = await scanning();
    const send = app.listeners.get("texts")!;
    app.press("Close");
    send({ blocks: [block("猫", 0)] } as never);
    send({ blocks: [block("猫", 0)] } as never);
    expect(app.text()).toBe("");
  });

  test("says so when the camera may not be used", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fake = fakeLive();
    fake.live.start.mockRejectedValueOnce(new Error("DENIED"));
    const app = await scanning(fake);
    expect(app.root.querySelector(".photo-status")!.textContent).toContain("Could not open the camera");
    expect(app.listeners.size).toBe(0);
    vi.restoreAllMocks();
  });
});
