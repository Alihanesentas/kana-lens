// A square of practice paper that is drawn on with a finger, a pen or the mouse.
import { svgElement } from "./dom";
import type { Point } from "./stroke-match";

const coordinates = (points: Point[]) => points.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join(" ");
export const lineOf = (points: Point[], className: string) => svgElement("polyline", { class: className, points: coordinates(points) });

// Hands over each line once it is drawn, on KanjiVG's 109 × 109 grid. `layers` lie under the line.
export function drawingPad(label: string, layers: SVGElement[], drawn: (line: Point[]) => void, ready = () => true) {
  const node = svgElement("svg", { viewBox: "0 0 109 109", class: "pad", role: "img", "aria-label": label });
  const hand = lineOf([], "hand");
  node.append(svgElement("path", { class: "guide", d: "M54.5,0V109M0,54.5H109" }), ...layers, hand);
  let line: Point[] = [];
  let pointer: number | undefined;

  function show(points: Point[]) {
    line = points;
    hand.setAttribute("points", coordinates(line));
  }
  function drop() {
    pointer = undefined;
    show([]);
  }
  // Where the pointer is on the grid the strokes are drawn on.
  function place(event: PointerEvent): Point {
    const box = node.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * 109, ((event.clientY - box.top) / box.height) * 109];
  }
  node.addEventListener("pointerdown", (event) => {
    if (pointer !== undefined || !event.isPrimary || event.button !== 0 || !ready()) return;
    event.preventDefault();
    pointer = event.pointerId;
    // Keeps the line going when the finger leaves the paper.
    node.setPointerCapture?.(event.pointerId);
    show([place(event)]);
  });
  node.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointer) show([...line, place(event)]);
  });
  node.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer) return;
    const finished = [...line, place(event)];
    drop();
    drawn(finished);
  });
  node.addEventListener("pointercancel", (event) => {
    if (event.pointerId === pointer) drop();
  });
  return { node, drop };
}
