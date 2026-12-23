// Finding a kanji one cannot type or read by drawing it.
import { action, element, svgElement } from "./dom";
import { kanjiFinder, type ShapeFile } from "./kanji-shapes";
import { drawingPad, lineOf } from "./pad";
import type { Point } from "./stroke-match";

export type LoadShapes = () => Promise<ShapeFile>;

export function drawPanel(load: LoadShapes, frequency: (char: string) => number | undefined, choose: (char: string) => void): HTMLDetailsElement {
  const node = document.createElement("details");
  node.className = "draw-kanji";
  const status = element("p");
  status.setAttribute("role", "status");
  node.append(element("summary", "Draw a kanji"), status);

  // The shapes are a file of their own, fetched the first time the panel is opened.
  let state: "closed" | "loading" | "ready" = "closed";
  node.addEventListener("toggle", async () => {
    if (!node.open || state !== "closed") return;
    state = "loading";
    status.textContent = "Loading…";
    try {
      const find = kanjiFinder(await load(), frequency);
      status.textContent = "";
      node.append(paper(find, choose));
      state = "ready";
    } catch (error) {
      console.error(error);
      status.textContent = "Drawing is not available: the kanji shapes could not be loaded.";
      state = "closed";
    }
  });
  return node;
}

function paper(find: (drawn: Point[][]) => string[], choose: (char: string) => void): HTMLElement {
  const node = element("div", "", "drawing");
  const drawn = svgElement("g", { class: "drawn" });
  const candidates = element("div", "", "candidates");
  candidates.setAttribute("aria-live", "polite");
  candidates.setAttribute("aria-label", "Kanji that look like it");
  let lines: Point[][] = [];

  function show(next: Point[][]) {
    lines = next;
    drawn.replaceChildren(...lines.map((line) => lineOf(line, "line")));
    candidates.replaceChildren(
      ...find(lines).map((char) => {
        const button = action(char, () => {
          show([]);
          choose(char);
        });
        button.lang = "ja";
        return button;
      }),
    );
  }
  const pad = drawingPad("Draw a kanji here", [drawn], (line) => show([...lines, line]));
  const tools = element("div", "", "tools");
  tools.append(action("Undo", () => show(lines.slice(0, -1)), "toggle"), action("Clear", () => show([]), "toggle"));
  node.append(candidates, pad.node, tools);
  return node;
}
