// Writing a character by hand on the screen, stroke by stroke in the right order.
import { action, element, svgElement } from "./dom";
import { judgeStroke, type Point, type Verdict } from "./stroke-match";
import type { Strokes } from "./strokes";

// Misses in a row on one stroke before it is shown.
const HINT_AFTER = 2;

function explain(verdict: Exclude<Verdict, { right: true }>, next: number): string {
  switch (verdict.reason) {
    case "order":
      return `That is stroke ${verdict.stroke + 1}. Stroke ${next + 1} comes first.`;
    case "backwards":
      return `Stroke ${next + 1} goes the other way.`;
    default:
      return `Not quite. Try stroke ${next + 1} again.`;
  }
}

export function writingPractice(char: string, { paths }: Strokes): HTMLElement {
  const node = element("div", "", "writing");
  // The card around it closes when it is clicked.
  node.addEventListener("click", (event) => event.stopPropagation());
  const pad = svgElement("svg", { viewBox: "0 0 109 109", class: "pad", role: "img", "aria-label": `Write ${char} here` });
  const [ghost, hint, written] = ["ghost", "hint", "written"].map((name) => svgElement("g", { class: name })) as [SVGElement, SVGElement, SVGElement];
  const hand = svgElement("polyline", { class: "hand", points: "" });
  pad.append(svgElement("path", { class: "guide", d: "M54.5,0V109M0,54.5H109" }), ghost, hint, written, hand);
  const status = element("p");
  status.setAttribute("role", "status");

  let next = 0;
  let misses = 0;
  let inARow = 0;
  let line: Point[] = [];
  let pointer: number | undefined;

  const stroke = (i: number) => svgElement("path", { d: paths[i]!, pathLength: "1" });
  const ask = () => (status.textContent = `Stroke ${next + 1} of ${paths.length}`);

  function show(points: Point[]) {
    line = points;
    hand.setAttribute("points", line.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join(" "));
  }

  function restart() {
    next = misses = inARow = 0;
    pointer = undefined;
    show([]);
    hint.replaceChildren();
    written.replaceChildren();
    ask();
  }

  function judge() {
    const verdict = judgeStroke(line, paths, next);
    if (!verdict.right) {
      misses++;
      inARow++;
      status.textContent = explain(verdict, next);
      if (inARow >= HINT_AFTER) hint.replaceChildren(stroke(next));
      return;
    }
    hint.replaceChildren();
    written.append(stroke(next));
    inARow = 0;
    next++;
    if (next < paths.length) ask();
    else status.textContent = misses === 0 ? "Written without a mistake." : `Done, with ${misses} ${misses === 1 ? "miss" : "misses"}.`;
  }

  // Where the pointer is on the grid the strokes are drawn on.
  function place(event: PointerEvent): Point {
    const box = pad.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * 109, ((event.clientY - box.top) / box.height) * 109];
  }
  pad.addEventListener("pointerdown", (event) => {
    if (pointer !== undefined || !event.isPrimary || event.button !== 0 || next >= paths.length) return;
    event.preventDefault();
    pointer = event.pointerId;
    // Keeps the line going when the finger leaves the paper.
    pad.setPointerCapture?.(event.pointerId);
    show([place(event)]);
  });
  pad.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointer) show([...line, place(event)]);
  });
  pad.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    line.push(place(event));
    judge();
    show([]);
  });
  pad.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    show([]);
  });

  const outline = action("Outline", () => {
    const shown = ghost.childElementCount === 0;
    ghost.replaceChildren(...(shown ? paths.map((_, i) => stroke(i)) : []));
    outline.setAttribute("aria-pressed", String(shown));
  }, "toggle");
  outline.setAttribute("aria-pressed", "false");
  const tools = element("div", "", "tools");
  tools.append(outline, action("Start over", restart, "toggle"));
  restart();
  node.append(pad, status, tools);
  return node;
}

// Opens the paper under the character's row, and puts it away again.
export function writeButton(char: string, strokes: Strokes, row: HTMLElement): HTMLButtonElement {
  let paper: HTMLElement | undefined;
  const button = action("Write", (event) => {
    event.stopPropagation();
    if (paper) paper.remove();
    paper = paper ? undefined : writingPractice(char, strokes);
    if (paper) row.append(paper);
    button.setAttribute("aria-expanded", String(Boolean(paper)));
  }, "toggle write");
  button.setAttribute("aria-label", `Practise writing ${char}`);
  button.setAttribute("aria-expanded", "false");
  return button;
}
