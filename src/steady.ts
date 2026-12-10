import type { Box, Found } from "./ocr";

// How many of the last readings are looked at, and in how many of them a sign must be read to be shown.
// On the phone a reading comes about three times a second, so a sign shows after ~0.7 s
// and goes ~1.4 s after it left the picture.
const WINDOW = 5;
const NEEDED = 2;
// How much the box of a new reading must overlap a sign's last box to be taken for the same sign.
const SAME_PLACE = 0.3;

type Sign = { seen: (Found | undefined)[] };

const area = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);

function overlap(a: Box, b: Box) {
  const shared = area({
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  });
  const both = area(a) + area(b) - shared;
  return both > 0 ? shared / both : 0;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
};

const readings = (sign: Sign) => sign.seen.filter((f): f is Found => f !== undefined);

// How alike a sign and a new reading are: their overlap, or for texts without a box, the same text.
function likeness(sign: Sign, found: Found) {
  const last = readings(sign).at(-1)!;
  if (last.box && found.box) return overlap(last.box, found.box);
  return !last.box && !found.box && last.text === found.text ? 1 : 0;
}

// The text read most often, the latest one on a tie, with its box in the middle of where it was read.
function settled(sign: Sign): Found {
  const all = readings(sign);
  const votes = new Map<string, number>();
  for (const { text } of all) votes.set(text, (votes.get(text) ?? 0) + 1);
  let text = all.at(-1)!.text;
  for (const [candidate, count] of votes) if (count > votes.get(text)!) text = candidate;
  const boxes = all.flatMap((f) => (f.box ? [f.box] : []));
  if (!boxes.length) return { text };
  const box = {
    left: median(boxes.map((b) => b.left)),
    top: median(boxes.map((b) => b.top)),
    right: median(boxes.map((b) => b.right)),
    bottom: median(boxes.map((b) => b.bottom)),
  };
  return { text, box };
}

// Top to bottom; signs on about the same line, left to right. Texts without a box come last.
function reading(a: Found, b: Found) {
  if (!a.box || !b.box) return Number(!a.box) - Number(!b.box);
  const line = Math.min(a.box.bottom - a.box.top, b.box.bottom - b.box.top) / 2;
  if (Math.abs(a.box.top - b.box.top) < line) return a.box.left - b.box.left;
  return a.box.top - b.box.top;
}

// Each live reading alone may misread a letter or place its box a little off.
// This follows each sign over the last readings and shows what most of them agree on.
export function steadier() {
  let signs: Sign[] = [];

  function steady(found: Found[]): Found[] {
    const pairs = signs.flatMap((sign) => found.map((f) => ({ sign, f, score: likeness(sign, f) })));
    pairs.sort((a, b) => b.score - a.score);
    const matched = new Map<Sign, Found>();
    const taken = new Set<Found>();
    for (const { sign, f, score } of pairs) {
      if (score < SAME_PLACE) break;
      if (matched.has(sign) || taken.has(f)) continue;
      matched.set(sign, f);
      taken.add(f);
    }
    for (const sign of signs) sign.seen = [...sign.seen, matched.get(sign)].slice(-WINDOW);
    signs = signs.filter((sign) => readings(sign).length > 0);
    for (const f of found) if (!taken.has(f)) signs.push({ seen: [f] });
    return signs
      .filter((sign) => readings(sign).length >= NEEDED)
      .map(settled)
      .sort(reading);
  }

  steady.clear = () => void (signs = []);
  return steady;
}
