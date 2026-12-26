// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { writeButton, writingPractice } from "../src/writing";

// 二: a short stroke over a long one.
const two = { paths: ["M30,35c10,0,30,-2,45,-3", "M12,80c20,0,50,-2,85,-3"], numbers: [] as [number, number][] };

function open() {
  const node = writingPractice("二", two);
  document.body.append(node);
  const pad = node.querySelector<SVGElement>("svg.pad")!;
  pad.getBoundingClientRect = () => ({ left: 100, top: 50, width: 218, height: 218 }) as DOMRect;
  const point = (type: string, x: number, y: number, more = {}) =>
    pad.dispatchEvent(new PointerEvent(type, { clientX: 100 + 2 * x, clientY: 50 + 2 * y, pointerId: 1, isPrimary: true, button: 0, bubbles: true, ...more }));
  const draw = (from: [number, number], to: [number, number]) => {
    point("pointerdown", ...from);
    for (let i = 1; i <= 10; i++) point("pointermove", from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10);
    point("pointerup", ...to);
  };
  const status = () => node.querySelector("[role=status]")!.textContent;
  const inked = () => node.querySelectorAll(".written path").length;
  const press = (name: string) => [...node.querySelectorAll("button")].find((b) => b.textContent === name)!;
  return { node, pad, point, draw, status, inked, press };
}
const FIRST: [[number, number], [number, number]] = [[31, 36], [74, 33]];
const SECOND: [[number, number], [number, number]] = [[13, 79], [96, 78]];

describe("writing a character by hand", () => {
  test("asks for each stroke in turn and inks it when it is right", () => {
    const pad = open();
    expect(pad.status()).toBe("Stroke 1 of 2");
    pad.draw(...FIRST);
    expect(pad.status()).toBe("Stroke 2 of 2");
    expect(pad.inked()).toBe(1);
    pad.draw(...SECOND);
    expect(pad.inked()).toBe(2);
    expect(pad.status()).toBe("Written without a mistake.");
  });

  test("says what was wrong and waits for the same stroke", () => {
    const pad = open();
    pad.draw(...SECOND);
    expect(pad.status()).toBe("That is stroke 2. Stroke 1 comes first.");
    pad.draw([74, 33], [31, 36]);
    expect(pad.status()).toBe("Stroke 1 goes the other way.");
    pad.draw([50, 10], [50, 100]);
    expect(pad.status()).toBe("Not quite. Try stroke 1 again.");
    expect(pad.inked()).toBe(0);
    pad.draw(...FIRST);
    pad.draw(...SECOND);
    expect(pad.status()).toBe("Done, with 3 misses.");
  });

  test("shows the stroke after two misses in a row", () => {
    const pad = open();
    pad.draw([50, 10], [50, 100]);
    expect(pad.node.querySelector(".hint path")).toBeNull();
    pad.draw([50, 10], [50, 100]);
    expect(pad.node.querySelector(".hint path")!.getAttribute("d")).toBe(two.paths[0]);
    pad.draw(...FIRST);
    expect(pad.node.querySelector(".hint path")).toBeNull();
  });

  test("can show the outline to trace, and starts over", () => {
    const pad = open();
    const outline = pad.press("Outline");
    expect(outline.getAttribute("aria-pressed")).toBe("false");
    expect(pad.node.querySelectorAll(".ghost path")).toHaveLength(0);
    outline.click();
    expect(outline.getAttribute("aria-pressed")).toBe("true");
    expect(pad.node.querySelectorAll(".ghost path")).toHaveLength(2);
    pad.draw(...FIRST);
    pad.press("Start over").click();
    expect(pad.inked()).toBe(0);
    expect(pad.status()).toBe("Stroke 1 of 2");
    expect(pad.node.querySelectorAll(".ghost path")).toHaveLength(2);
  });

  test("shows the line while it is drawn and clears it after", () => {
    const pad = open();
    pad.point("pointerdown", 31, 36);
    pad.point("pointermove", 50, 35);
    expect(pad.node.querySelector(".hand")!.getAttribute("points")).toBe("31,36 50,35");
    pad.point("pointerup", 74, 33);
    expect(pad.node.querySelector(".hand")!.getAttribute("points")).toBe("");
  });

  test("drops a line the device interrupts, and ignores a second finger", () => {
    const pad = open();
    pad.point("pointerdown", 31, 36);
    pad.point("pointerdown", 80, 80, { pointerId: 2, isPrimary: false });
    pad.point("pointermove", 90, 90, { pointerId: 2, isPrimary: false });
    expect(pad.node.querySelector(".hand")!.getAttribute("points")).toBe("31,36");
    pad.point("pointercancel", 50, 35);
    expect(pad.node.querySelector(".hand")!.getAttribute("points")).toBe("");
    expect(pad.status()).toBe("Stroke 1 of 2");
  });

  test("takes no more strokes once it is written", () => {
    const pad = open();
    pad.draw(...FIRST);
    pad.draw(...SECOND);
    pad.draw(...FIRST);
    expect(pad.status()).toBe("Written without a mistake.");
  });
});

describe("the write button", () => {
  test("opens the pad under the character and closes it, without closing the card", () => {
    const card = document.createElement("article");
    const clicked = vi.fn();
    card.addEventListener("click", clicked);
    const row = document.createElement("li");
    card.append(row);
    const button = writeButton("二", two, row);
    row.append(button);
    expect(button.getAttribute("aria-label")).toBe("Practise writing 二");
    button.click();
    expect(row.querySelector(".writing")).not.toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    row.querySelector<HTMLElement>(".writing")!.click();
    button.click();
    expect(row.querySelector(".writing")).toBeNull();
    expect(clicked).not.toHaveBeenCalled();
  });
});
