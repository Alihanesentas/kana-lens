// The phrases of a sentence mixed up, for the reader to put in order again. Japanese lets most of them
// stand anywhere before the predicate, so another right order is taken as well.
import { action, element } from "./dom";
import { sentencesOf, withoutMarks } from "./marks";
import { phrases, type Phrase } from "./phrases";
import type { Word } from "./words";

const [FEWEST, MOST] = [3, 8];
const TIED = ["owner (of)", "modifier", "adverb", "describes the next word", "conjunction", "interjection", "prefix"];

type Piece = Phrase & { first: Word; last: Word };

// The first sentence of the text that is neither too short to mix up nor too long to hold in mind.
function sentenceToOrder(words: Word[]): Piece[] | undefined {
  for (const sentence of sentencesOf(withoutMarks(words))) {
    const found = phrases(sentence);
    if (found.length < FEWEST || found.length > MOST) continue;
    // The same phrase twice could not be told apart.
    if (new Set(found.map((p) => p.text)).size < found.length) continue;
    return found.map((phrase) => ({ ...phrase, first: sentence[phrase.words[0]!]!, last: sentence[phrase.words.at(-1)!]! }));
  }
  return undefined;
}

// Whether the phrases, given by their places in the text, make a good sentence in this order as well:
// what belongs to the next phrase stays before it, and each part of the sentence keeps its end.
export function alsoRight(pieces: Pick<Piece, "role" | "first" | "last">[], order: number[]): boolean {
  // Where a part ends: at の or a describing verb nothing does, but at て, から or the last predicate.
  const part: number[] = [];
  let nth = 0;
  pieces.forEach((piece, i) => {
    part[i] = nth;
    const ends = piece.last.detail === "接続助詞" || (piece.role === "predicate" && i < pieces.length - 1);
    if (ends) nth++;
  });
  // The last noun of each part that a verb describes, or the last verb made into one: 本を読むのが好き.
  const described: number[] = Array(nth + 1).fill(-1);
  pieces.forEach((piece, i) => {
    if (piece.role === "describes the next word") described[part[i]!] = i + 1;
    else if (piece.role !== "predicate" && ["動詞", "形容詞"].includes(piece.first.pos)) described[part[i]!] = i;
  });
  for (let place = 0; place < order.length; place++) {
    const i = order[place]!;
    if (part[i] !== part[place]) return false;
    const closes = i === pieces.length - 1 || part[i + 1] !== part[i];
    if (closes && place !== i) return false;
    // 母が作ったケーキ: who made it belongs to the cake, as does all else before it.
    if (i <= described[part[i]!]! && place !== i) return false;
    const tied = TIED.includes(pieces[i]!.role ?? "") || pieces[i]!.role === undefined;
    if (tied && !closes && order[place + 1] !== i + 1) return false;
  }
  return true;
}

function mixed(count: number, random: () => number): number[] {
  const rest = Array.from({ length: count }, (_, i) => i);
  const order = Array.from({ length: count }, () => rest.splice(Math.floor(random() * rest.length), 1)[0]!);
  // Not in the right order from the start.
  return order.every((n, i) => n === i) ? [...order.slice(1), order[0]!] : order;
}

function practice(pieces: Piece[], random: () => number): HTMLElement {
  const node = element("div", "", "practice order");
  const line = element("div", "", "choices placed");
  line.setAttribute("aria-label", "Your sentence");
  const choices = element("div", "", "choices");
  const status = element("p");
  status.setAttribute("role", "status");
  const controls = element("div", "", "controls");
  let offered: number[] = [];
  let placed: number[] = [];

  const tile = (i: number, press: () => void) => {
    const button = action(pieces[i]!.text, press);
    button.lang = "ja";
    return button;
  };

  function draw() {
    // The button pressed goes away: the keyboard stays with the practice.
    if (node.contains(document.activeElement)) node.focus({ preventScroll: true });
    line.replaceChildren(
      ...placed.map((i) => tile(i, () => {
        placed = placed.filter((n) => n !== i);
        draw();
      })),
    );
    choices.replaceChildren(
      ...offered.filter((i) => !placed.includes(i)).map((i) => tile(i, () => {
        placed.push(i);
        draw();
      })),
    );
    controls.replaceChildren();
    status.textContent = placed.length === 0 ? "Tap the phrases in order." : "";
    if (placed.length === pieces.length) check();
  }

  function check() {
    const text = pieces.map((p) => p.text).join("");
    if (placed.every((n, i) => n === i)) status.textContent = "Right, as in the text.";
    else if (alsoRight(pieces, placed)) status.textContent = `Also right. The text has ${text}.`;
    else {
      const astray = pieces[placed.find((n, i) => n !== i)!]!.text;
      status.textContent = `Not the order of the text: ${astray} stands elsewhere there. Tap a phrase to take it back.`;
      return;
    }
    line.querySelectorAll("button").forEach((button) => (button.disabled = true));
    controls.replaceChildren(action("Again", start, "toggle"));
  }

  function start() {
    offered = mixed(pieces.length, random);
    placed = [];
    draw();
  }
  node.tabIndex = -1;
  node.append(line, choices, status, controls);
  start();
  return node;
}

// Puts the practice in place of the sentence, which would give the order away.
export function orderButton(words: Word[], sentence: HTMLElement, random = Math.random): HTMLButtonElement | undefined {
  const pieces = sentenceToOrder(words);
  if (!pieces) return undefined;
  let shown: HTMLElement | undefined;
  const button = action("Word order", () => {
    shown?.remove();
    shown = shown ? undefined : practice(pieces, random);
    if (shown) sentence.append(shown);
    sentence.classList.toggle("practising", Boolean(shown));
    button.setAttribute("aria-pressed", String(Boolean(shown)));
  }, "toggle");
  button.title = "Put the phrases in order";
  button.setAttribute("aria-pressed", "false");
  return button;
}
