import type { Box, Found } from "./ocr";

// A text with what tells whether it goes on in the one below it: how it was read, marks and
// all, and the boxes of its first and last line. `height` is that of its letters.
export type Piece = { found: Found; raw: string; first?: Line; last?: Line };
export type Line = { box: Box; height: number };

const SENTENCE_END = /[。．！？!?][」』）)\]]*$/u;
const PRICE_END = /[¥￥]\s*[\d０-９,，.]+$|[\d０-９]\s*円(?:\s*[（(]?税[込抜][）)]?)?$/u;
const LIST_ITEM = /^(?:[・•●○■□◆◇▶※*＊①-⑳-]|[\d０-９]+[.)．）、])/u;
const HIRAGANA = /\p{Script=Hiragana}/u;

// All of these are counted in letters, as a letter is about as wide as it is high.
// Lines set twice as far apart as usual were read with gaps of up to 1.7 letters.
const WIDEST_GAP = 1.8;
const OVERLAP = 0.5;
const ALIGNED = 1.5;
// A line is broken where the next word no longer fits, so it ends about this near the right edge.
const FULL = 2;
// Shorter lines stacked on each other are names on a sign or a menu, not a broken sentence.
const SHORTEST = 5;
// Lines of only kana are read a little lower than those with kanji.
const SAME_SIZE = 1.5;

export const around = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map((b) => b.left)),
  top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)),
  bottom: Math.max(...boxes.map((b) => b.bottom)),
});

const middle = (b: Box) => (b.left + b.right) / 2;

// Whether `below` is the rest of the sentence that `above` had no room for.
function goesOn(above: Piece, below: Piece): boolean {
  if (!above.last || !below.first || !above.found.box) return false;
  const { box: a, height } = above.last;
  const { box: b } = below.first;
  const letter = Math.min(height, below.first.height);
  if (Math.max(height, below.first.height) > letter * SAME_SIZE) return false;
  const gap = b.top - a.bottom;
  if (gap > letter * WIDEST_GAP || gap < -letter * OVERLAP) return false;
  if (Math.abs(a.left - b.left) > letter * ALIGNED && Math.abs(middle(a) - middle(b)) > letter * ALIGNED) return false;
  if (a.right - a.left < letter * SHORTEST) return false;
  if (a.right < Math.max(above.found.box.right, b.right) - letter * FULL) return false;
  if (SENTENCE_END.test(above.raw) || PRICE_END.test(above.raw) || LIST_ITEM.test(below.raw)) return false;
  return HIRAGANA.test(above.raw + below.raw);
}

// ML Kit often takes each line of widely spaced text for a text of its own. Lines that carry on
// a sentence are put back together by how they are laid out, as many have no 。 at their end.
export function joinBrokenLines(pieces: Piece[]): Found[] {
  const joined: Piece[] = [];
  for (const piece of [...pieces].sort((a, b) => (a.found.box?.top ?? 0) - (b.found.box?.top ?? 0))) {
    const i = joined.findIndex((above) => goesOn(above, piece));
    const above = joined[i];
    if (!above) {
      joined.push(piece);
      continue;
    }
    joined[i] = {
      found: { text: above.found.text + piece.found.text, box: around([above.found.box!, piece.found.box!]) },
      raw: piece.raw,
      first: above.first,
      last: piece.last,
    };
  }
  return joined.map((piece) => piece.found);
}
