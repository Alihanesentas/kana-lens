// Finds the kanji that look like what was drawn, by the strokes KanjiVG has for each.
// Named with its ending, as the script that builds the shapes runs this file in Node.
import { evenly, pointsOf, type Point } from "./stroke-match.ts";

// Points kept of each stroke: enough to tell a hook from a line.
const POINTS = 6;
const CODE = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const GRID = 109;

// Each kanji with its strokes, a stroke being twelve characters: x and y of six points.
export type ShapeFile = Record<string, string>;

export const shapeOf = (paths: string[]): string =>
  paths
    .map((d) => evenly(pointsOf(d), POINTS).flat().map((v) => CODE[Math.max(0, Math.min(63, Math.round((v / GRID) * 63)))]).join(""))
    .join("");

type Shape = { char: string; strokes: Point[][] };

// Moved to the middle and made as large as the square, so where and how large it was drawn does not matter.
function fitted(strokes: Point[][]): Point[][] {
  const all = strokes.flat();
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = 100 / Math.max(right - left, bottom - top, 1);
  return strokes.map((stroke) =>
    stroke.map(([x, y]): Point => [50 + (x - (left + right) / 2) * scale, 50 + (y - (top + bottom) / 2) * scale]),
  );
}

function read(char: string, coded: string): Shape {
  const strokes: Point[][] = [];
  for (let at = 0; at < coded.length; at += POINTS * 2) {
    strokes.push(Array.from({ length: POINTS }, (_, i): Point => [CODE.indexOf(coded[at + i * 2]!), CODE.indexOf(coded[at + i * 2 + 1]!)]));
  }
  return { char, strokes: fitted(strokes) };
}

const BACKWARDS = 12;
function apart(a: Point[], b: Point[]): number {
  let [same, turned] = [0, 0];
  for (let i = 0; i < POINTS; i++) {
    const [x, y] = a[i]!;
    const [p, q] = [b[i]!, b[POINTS - 1 - i]!];
    // Math.hypot is several times slower, and this runs for every stroke of every kanji.
    same += Math.sqrt((x - p[0]) ** 2 + (y - p[1]) ** 2);
    turned += Math.sqrt((x - q[0]) ** 2 + (y - q[1]) ** 2);
  }
  return Math.min(same, turned + BACKWARDS * POINTS) / POINTS;
}

// What a stroke too many or too few costs, and one out of its order.
const MISSING = 32;
const ORDER = 3;

// How far the drawing is from the kanji, for each stroke of it; given up on once it passes the limit.
function difference(drawn: Point[][], kanji: Point[][], limit: number): number {
  const most = Math.max(drawn.length, kanji.length);
  let sum = Math.abs(drawn.length - kanji.length) * MISSING;
  if (sum / most > limit) return Infinity;
  const [few, many] = drawn.length <= kanji.length ? [drawn, kanji] : [kanji, drawn];
  const used = new Set<number>();
  let last = -1;
  for (const stroke of few) {
    let [best, at] = [Infinity, -1];
    for (let j = 0; j < many.length; j++) {
      if (used.has(j)) continue;
      const cost = apart(stroke, many[j]!) + (j === last + 1 ? 0 : ORDER);
      if (cost < best) [best, at] = [cost, j];
    }
    used.add(at);
    last = at;
    sum += best;
    if (sum / most > limit) return Infinity;
  }
  return sum / most;
}

export type FindKanji = (drawn: Point[][]) => string[];

// Beyond this it looks like nothing in the list.
const FARTHEST = 40;

// The likeliest first. Of two that fit about as well the more common one is meant more often.
export function kanjiFinder(file: ShapeFile, frequency: (char: string) => number | undefined, count = 8): FindKanji {
  const byStrokes = new Map<number, (Shape & { rare: number })[]>();
  for (const [char, coded] of Object.entries(file)) {
    const shape = { ...read(char, coded), rare: Math.min(frequency(char) ?? 3500, 3500) / 1000 };
    const same = byStrokes.get(shape.strokes.length);
    if (same) same.push(shape);
    else byStrokes.set(shape.strokes.length, [shape]);
  }
  return (lines) => {
    const drawn = lines.filter((line) => line.length > 0).map((line) => evenly(line, POINTS));
    if (drawn.length === 0) return [];
    const mine = fitted(drawn);
    let found: [number, string][] = [];
    // The same number of strokes first: what they leave as the last of the list rules most others out early.
    for (const more of [0, 1, -1, 2, -2]) {
      for (const { char, strokes, rare } of byStrokes.get(mine.length + more) ?? []) {
        const limit = found.length < count ? FARTHEST : found[count - 1]![0];
        const far = difference(mine, strokes, limit) + rare;
        if (far >= limit) continue;
        found = [...found, [far, char] as [number, string]].sort((a, b) => a[0] - b[0]).slice(0, count);
      }
    }
    return found.map(([, char]) => char);
  };
}
