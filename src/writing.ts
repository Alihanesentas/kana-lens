// Writing a character by hand on the screen, stroke by stroke in the right order.
import { action, element, svgElement } from "./dom";
import { drawingPad } from "./pad";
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
  const [ghost, hint, written] = ["ghost", "hint", "written"].map((name) => svgElement("g", { class: name })) as [SVGElement, SVGElement, SVGElement];
  const pad = drawingPad(`Write ${char} here`, [ghost, hint, written], judge, () => next < paths.length);
  const status = element("p");
  status.setAttribute("role", "status");

  let next = 0;
  let misses = 0;
  let inARow = 0;

  const stroke = (i: number) => svgElement("path", { d: paths[i]!, pathLength: "1" });
  const ask = () => (status.textContent = `Stroke ${next + 1} of ${paths.length}`);

  function restart() {
    next = misses = inARow = 0;
    pad.drop();
    hint.replaceChildren();
    written.replaceChildren();
    ask();
  }

  function judge(line: Point[]) {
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

  const outline = action("Outline", () => {
    const shown = ghost.childElementCount === 0;
    ghost.replaceChildren(...(shown ? paths.map((_, i) => stroke(i)) : []));
    outline.setAttribute("aria-pressed", String(shown));
  }, "toggle");
  outline.setAttribute("aria-pressed", "false");
  const tools = element("div", "", "tools");
  tools.append(outline, action("Start over", restart, "toggle"));
  restart();
  node.append(pad.node, status, tools);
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
