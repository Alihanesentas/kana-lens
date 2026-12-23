// Tells whether a stroke drawn by hand is the one that comes next, on KanjiVG's 109 × 109 grid.

export type Point = [number, number];

export type Verdict =
  | { right: true }
  // "order" names the stroke that was drawn instead, counted from 0.
  | { right: false; reason: "backwards" | "shape" }
  | { right: false; reason: "order"; stroke: number };

const COUNT = 24;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (points: Point[]) => points.slice(1).reduce((sum, p, i) => sum + gap(points[i]!, p), 0);

// The same line as `count` points, evenly spaced, so two strokes can be compared point by point
// however fast each part was drawn.
export function evenly(points: Point[], count = COUNT): Point[] {
  const step = lengthOf(points) / (count - 1);
  if (step === 0) return Array.from({ length: count }, () => points[0]!);
  const even: Point[] = [points[0]!];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    let from = points[i - 1]!;
    const to = points[i]!;
    let part = gap(from, to);
    while (part >= left && even.length < count - 1) {
      const t = left / part;
      from = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      even.push(from);
      part = gap(from, to);
      left = step;
    }
    left -= part;
  }
  even.push(points.at(-1)!);
  return even;
}

// The commands KanjiVG draws with: moves, lines and cubic curves, absolute or relative.
export function pointsOf(d: string): Point[] {
  const points: Point[] = [];
  let at: Point = [0, 0];
  let control: Point = at;
  for (const [, command, numbers] of d.matchAll(/([MmLlCcSs])([^MmLlCcSs]*)/g)) {
    const values = [...numbers!.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map(Number);
    const relative = command === command!.toLowerCase();
    const size = { m: 2, l: 2, c: 6, s: 4 }[command!.toLowerCase()]!;
    for (let i = 0; i + size <= values.length; i += size) {
      const [x, y] = relative ? at : [0, 0];
      const pairs: Point[] = [];
      for (let j = i; j < i + size; j += 2) pairs.push([values[j]! + x, values[j + 1]! + y]);
      const end = pairs.at(-1)!;
      if (size === 2) {
        points.push(end);
        at = control = end;
        continue;
      }
      // S mirrors the last control point of the curve before it.
      const first: Point = size === 4 ? [2 * at[0] - control[0], 2 * at[1] - control[1]] : pairs[0]!;
      const second = pairs.at(-2)!;
      for (let step = 1; step <= 16; step++) {
        const t = step / 16;
        const u = 1 - t;
        const along = (k: 0 | 1) => u ** 3 * at[k] + 3 * u * u * t * first[k] + 3 * u * t * t * second[k] + t ** 3 * end[k];
        points.push([along(0), along(1)]);
      }
      control = second;
      at = end;
    }
  }
  return evenly(points);
}

const middle = (points: Point[]): Point => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
];
const apart = (a: Point[], b: Point[]) => a.reduce((sum, p, i) => sum + gap(p, b[i]!), 0) / a.length;

// How far a stroke may lie from its place, and how far its shape may differ once it is laid over it.
const PLACE = 20;
const SHAPE = 9;

// The mean distance between the strokes, or undefined when they are not the same stroke.
function difference(drawn: Point[], wanted: Point[]): number | undefined {
  const place = apart(drawn, wanted);
  if (place > PLACE) return undefined;
  const [from, to] = [middle(drawn), middle(wanted)];
  const laidOver = drawn.map(([x, y]): Point => [x - from[0] + to[0], y - from[1] + to[1]]);
  const [long, short] = [lengthOf(wanted), lengthOf(drawn)];
  if (apart(laidOver, wanted) > Math.max(SHAPE, long * 0.12)) return undefined;
  // A dot is short, so its length says little; its direction must be right all the same.
  if (short < long * 0.5 - 2 || short > long * 1.8 + 12) return undefined;
  const heading = (points: Point[], i: number, j: number): Point => [points[j]![0] - points[i]![0], points[j]![1] - points[i]![1]];
  const same = ([ax, ay]: Point, [bx, by]: Point) => ax * bx + ay * by > 0.4 * Math.hypot(ax, ay) * Math.hypot(bx, by);
  const half = COUNT >> 1;
  if (!same(heading(drawn, 0, half), heading(wanted, 0, half)) || !same(heading(drawn, half, COUNT - 1), heading(wanted, half, COUNT - 1))) {
    return undefined;
  }
  return place;
}

// `next` is the stroke to be drawn, counted from 0.
export function judgeStroke(drawn: Point[], paths: string[], next: number): Verdict {
  if (drawn.length < 2 || lengthOf(drawn) < 3) return { right: false, reason: "shape" };
  const mine = evenly(drawn);
  const found = difference(mine, pointsOf(paths[next]!));
  // Strokes side by side look alike, so one that lies much nearer to a later stroke is that one.
  let closest = { stroke: next, difference: found === undefined ? Infinity : Math.max(4, found * 0.5) };
  for (let stroke = next + 1; stroke < paths.length; stroke++) {
    const other = difference(mine, pointsOf(paths[stroke]!));
    if (other !== undefined && other < closest.difference) closest = { stroke, difference: other };
  }
  if (closest.stroke !== next) return { right: false, reason: "order", stroke: closest.stroke };
  if (found !== undefined) return { right: true };
  const backwards = difference([...mine].reverse(), pointsOf(paths[next]!)) !== undefined;
  return { right: false, reason: backwards ? "backwards" : "shape" };
}
