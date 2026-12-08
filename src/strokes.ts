// Stroke order from KanjiVG: each stroke is an SVG path on a 109 × 109 grid.

// KanjiVG names its files by the code point, in five hex digits.
export const codeOf = (char: string) => char.codePointAt(0)!.toString(16).padStart(5, "0");

export type Strokes = { paths: string[]; numbers: [number, number][] };

export function strokesFromKanjiVg(svg: string): Strokes {
  const paths: [number, string][] = [];
  for (const path of svg.matchAll(/<path\b[^>]*>/g)) {
    const number = /\bid="kvg:[0-9a-f]+(?:-[^"]*)?-s(\d+)"/.exec(path[0]);
    const d = /\bd="([^"]+)"/.exec(path[0]);
    if (number && d) paths.push([Number(number[1]), d[1]!]);
  }
  // KanjiVG places the numbers so that they do not cover each other.
  const numbers: [number, [number, number]][] = [];
  for (const text of svg.matchAll(/<text transform="matrix\(1 0 0 1 (-?[\d.]+) (-?[\d.]+)\)">(\d+)<\/text>/g)) {
    numbers.push([Number(text[3]), [Number(text[1]), Number(text[2])]]);
  }
  const byNumber = <T>(list: [number, T][]) => list.sort((a, b) => a[0] - b[0]).map(([, value]) => value);
  return { paths: byNumber(paths), numbers: byNumber(numbers) };
}

export type LoadStrokes = (char: string) => Promise<Strokes | undefined>;

// Fetches one kanji's strokes when its card is opened.
export function strokeLoader(base: string, fetch = globalThis.fetch): LoadStrokes {
  const cache = new Map<string, Promise<Strokes | undefined>>();
  return (char) => {
    let strokes = cache.get(char);
    if (!strokes) {
      strokes = fetch(`${base}/${codeOf(char)}.json`)
        .then((response) => (response.ok ? (response.json() as Promise<Strokes>) : undefined))
        .catch(() => undefined);
      cache.set(char, strokes);
    }
    return strokes;
  };
}
