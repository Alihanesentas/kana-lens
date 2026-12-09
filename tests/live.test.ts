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
  return { root, press, text, ...fake };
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
    app.send("texts", { blocks: [block("猫", 0), block("EXIT", 100), block("犬", 200)] });
    expect(app.text()).toBe("猫\n犬");
    expect(app.live.mark).toHaveBeenLastCalledWith({
      boxes: [
        { left: 0, top: 10, right: 50, bottom: 30 },
        { left: 200, top: 10, right: 250, bottom: 30 },
      ],
    });
  });

  test("takes a tapped box to its cards", async () => {
    const app = await scanning();
    app.send("texts", { blocks: [block("猫", 0), block("犬", 200)] });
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
