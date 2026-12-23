// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { startApp, type Engine } from "../src/app";
import { drawPanel } from "../src/draw-kanji";
import { shapeOf } from "../src/kanji-shapes";

const FILE = {
  一: shapeOf(["M11,54c30,0,60,-2,88,-3"]),
  十: shapeOf(["M12,48c30,0,60,-3,85,-3", "M54,12c0,30,0,60,0,86"]),
};
const wait = () => new Promise((resolve) => setTimeout(resolve));

function pen(root: HTMLElement) {
  const pad = root.querySelector<SVGElement>("svg.pad")!;
  pad.getBoundingClientRect = () => ({ left: 0, top: 0, width: 109, height: 109 }) as DOMRect;
  return (from: [number, number], to: [number, number]) => {
    const point = (type: string, x: number, y: number) =>
      pad.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, bubbles: true }));
    point("pointerdown", ...from);
    point("pointermove", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    point("pointerup", ...to);
  };
}

async function open(load = async () => FILE as Record<string, string>) {
  const choose = vi.fn();
  const node = drawPanel(load, () => undefined, choose);
  node.open = true;
  node.dispatchEvent(new Event("toggle"));
  await wait();
  const found = () => [...node.querySelectorAll(".candidates button")].map((b) => b.textContent);
  const press = (name: string) => [...node.querySelectorAll("button")].find((b) => b.textContent === name)!.click();
  return { node, choose, found, press, status: () => node.querySelector("[role=status]")!.textContent };
}

describe("drawing a kanji", () => {
  test("loads the shapes only when it is opened, once", async () => {
    const load = vi.fn(async () => FILE as Record<string, string>);
    const node = drawPanel(load, () => undefined, () => {});
    expect(node.querySelector("summary")!.textContent).toBe("Draw a kanji");
    expect(load).not.toHaveBeenCalled();
    for (const _ of [1, 2]) {
      node.open = true;
      node.dispatchEvent(new Event("toggle"));
      await wait();
    }
    expect(load).toHaveBeenCalledTimes(1);
    expect(node.querySelectorAll("svg.pad")).toHaveLength(1);
  });

  test("offers the kanji that look like it after each stroke", async () => {
    const app = await open();
    const draw = pen(app.node);
    draw([12, 50], [97, 48]);
    expect(app.found()[0]).toBe("一");
    draw([54, 12], [54, 98]);
    expect(app.found()[0]).toBe("十");
    expect(app.node.querySelectorAll(".drawn polyline")).toHaveLength(2);
  });

  test("takes back the last stroke, or all of them", async () => {
    const app = await open();
    const draw = pen(app.node);
    draw([12, 50], [97, 48]);
    draw([54, 12], [54, 98]);
    app.press("Undo");
    expect(app.found()[0]).toBe("一");
    app.press("Clear");
    expect(app.found()).toEqual([]);
    expect(app.node.querySelectorAll(".drawn polyline")).toHaveLength(0);
  });

  test("hands over the kanji chosen and clears the paper for the next", async () => {
    const app = await open();
    pen(app.node)([12, 50], [97, 48]);
    app.node.querySelector<HTMLButtonElement>(".candidates button")!.click();
    expect(app.choose).toHaveBeenCalledWith("一");
    expect(app.found()).toEqual([]);
    expect(app.node.querySelectorAll(".drawn polyline")).toHaveLength(0);
  });

  test("says so when the shapes cannot be loaded, and tries again next time", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let there = false;
    const app = await open(async () => {
      if (!there) throw new Error("404");
      return FILE;
    });
    expect(app.status()).toBe("Drawing is not available: the kanji shapes could not be loaded.");
    there = true;
    app.node.dispatchEvent(new Event("toggle"));
    await wait();
    expect(app.status()).toBe("");
    expect(app.node.querySelector("svg.pad")).not.toBeNull();
  });
});

describe("drawing in the app", () => {
  const engine: Engine = {
    split: (text) => [...text].map((c) => ({ surface: c, base: c, reading: c, romaji: c, pos: "名詞" })),
    lookup: () => [],
  };

  test("adds each kanji to the text", async () => {
    const root = document.createElement("div");
    await startApp(root, async () => engine, { shapes: async () => FILE });
    const panel = root.querySelector<HTMLDetailsElement>("details.draw-kanji")!;
    panel.open = true;
    panel.dispatchEvent(new Event("toggle"));
    await wait();
    for (const _ of [1, 2]) {
      pen(panel)([12, 50], [97, 48]);
      panel.querySelector<HTMLButtonElement>(".candidates button")!.click();
    }
    expect(root.querySelector("textarea")!.value).toBe("一一");
    expect(root.querySelectorAll("article")).toHaveLength(2);
    expect(panel.open).toBe(true);
  });

  test("waits for the dictionary", async () => {
    const root = document.createElement("div");
    let loaded!: (engine: Engine) => void;
    const started = startApp(root, () => new Promise<Engine>((resolve) => (loaded = resolve)), { shapes: async () => FILE });
    expect(root.querySelector<HTMLElement>(".draw-kanji")!.hidden).toBe(true);
    loaded(engine);
    await started;
    expect(root.querySelector<HTMLElement>(".draw-kanji")!.hidden).toBe(false);
  });

  test("is not offered without the shapes", async () => {
    const root = document.createElement("div");
    await startApp(root, async () => engine);
    expect(root.querySelector(".draw-kanji")).toBeNull();
  });
});
