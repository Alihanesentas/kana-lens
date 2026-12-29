// The whole sentence: furigana, romaji, the script mix and the translation.
import { patternList } from "./patterns";
import { action, element, listenButton, withReadings } from "./dom";
import { groupByScript } from "./group";
import { numberList } from "./number-list";
import { phrases } from "./phrases";
import { copyButton } from "./copy-readings";
import type { Speak } from "./speech";
import type { Translate } from "./translator";
import { orderButton } from "./order-practice";
import type { Word } from "./words";
import { particleButton } from "./particle-practice";

// The words in the order they appear, with whatever lies between them kept as plain text.
function annotate(text: string, words: Word[]): Node[] {
  const nodes: Node[] = [];
  let at = 0;
  for (const [i, word] of words.entries()) {
    const found = text.indexOf(word.surface, at);
    if (found < 0) continue;
    if (found > at) nodes.push(document.createTextNode(text.slice(at, found)));
    const span = element("span", "", "w");
    span.dataset.i = String(i);
    span.append(...withReadings(word.surface, word.reading));
    nodes.push(span);
    at = found + word.surface.length;
  }
  if (at < text.length) nodes.push(document.createTextNode(text.slice(at)));
  return nodes;
}

// The sentence cut into phrases, each with the role it plays.
function structure(words: Word[]): HTMLElement {
  const node = element("ol", "", "phrases");
  node.setAttribute("aria-label", "Sentence structure");
  for (const phrase of phrases(words)) {
    const item = element("li", "", "phrase");
    item.dataset.words = phrase.words.join(",");
    const text = element("span", phrase.text, "text");
    text.lang = "ja";
    item.append(text);
    if (phrase.role) item.append(element("span", phrase.role, "role"));
    node.append(item);
  }
  return node;
}

const SCRIPT_NAMES = { kanji: "Kanji", hiragana: "Hiragana", katakana: "Katakana" } as const;

// A bar showing how much of the text is written in each script.
function scriptMix(text: string): HTMLElement | undefined {
  const counts = { kanji: 0, hiragana: 0, katakana: 0 };
  for (const segment of groupByScript(text)) {
    if (segment.script !== "other") counts[segment.script] += [...segment.text].length;
  }
  const total = counts.kanji + counts.hiragana + counts.katakana;
  if (total === 0) return undefined;
  const shown = (Object.keys(counts) as (keyof typeof counts)[]).filter((s) => counts[s] > 0);
  const node = element("figure", "", "mix");
  const bar = element("div", "", "bar");
  bar.setAttribute("aria-hidden", "true");
  const legend = element("figcaption");
  for (const script of shown) {
    const share = (counts[script] / total) * 100;
    const part = element("span", "", script);
    part.style.width = `${share.toFixed(1)}%`;
    bar.append(part);
    legend.append(element("span", `${SCRIPT_NAMES[script]} ${Math.round(share)}%`, script));
  }
  node.append(bar, legend);
  return node;
}

type SentenceTools = { translation?: HTMLElement; speak?: Speak; furiganaToggle: () => HTMLButtonElement };

export function sentence(text: string, words: Word[], tools: SentenceTools): HTMLElement {
  const node = element("div", "", "sentence");
  const original = element("p", "", "original");
  original.lang = "ja";
  original.append(...annotate(text.trim(), words));
  const romaji = words.map((w) => w.romaji).join(" ");
  const line = element("div", "", "line");
  line.append(original);
  const buttons = element("div", "", "tools");
  if (tools.speak) buttons.append(listenButton(tools.speak, text.trim(), "Listen to the sentence"));
  buttons.append(tools.furiganaToggle());
  if (/\p{Script=Han}/u.test(text)) buttons.append(copyButton(text.trim(), words));
  line.append(buttons);
  node.append(line, element("p", romaji, "romaji"), structure(words));
  const numbers = numberList(text, tools.speak);
  if (numbers) node.append(numbers);
  const mix = scriptMix(text);
  if (mix) node.append(mix);
  const patterns = patternList(words);
  if (patterns) node.querySelector(".phrases")!.after(patterns);
  if (tools.translation) node.append(tools.translation);
  const practices = [particleButton(text.trim(), words, node), orderButton(words, node)].filter((button) => button !== undefined);
  if (practices.length > 0) {
    const row = element("div", "", "tools");
    row.append(...practices);
    // One at a time: opening one closes the other.
    row.addEventListener("click", ({ target }) => practices.find((b) => b !== target && b.getAttribute("aria-pressed") === "true")?.click(), true);
    node.append(row);
  }
  return node;
}

// The translators that have answered once: their model is loaded, so they are quick from now on.
const answered = new WeakSet<Translate>();

// Translates once typing pauses; an answer for older text lands in a discarded element.
// A translation already known is shown at once.
export function translator(translate: Translate): (text: string) => HTMLElement {
  let last = "";
  let node = element("p");
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (text) => {
    if (text === last) return node;
    last = text;
    clearTimeout(timer);
    const ready = text ? translate.known?.(text) : undefined;
    const waiting = answered.has(translate) ? "Translating…" : "Translating… (the first one takes longer)";
    const target = (node = element("p", ready ?? waiting, "translation"));
    if (text && ready === undefined) {
      timer = setTimeout(async () => {
        try {
          target.textContent = await translate(text);
          answered.add(translate);
        } catch (error) {
          console.error(error);
          target.textContent = "Translation not available.";
          // Lets the next keystroke try again.
          if (node === target) last = "";
        }
      }, 600);
    }
    return target;
  };
}

// Pointing at a card lights its word in the sentence; clicking a word in the sentence finds its card.
export function link(sentence: HTMLElement, cards: HTMLElement[]) {
  cards.forEach((card, i) => {
    const word = sentence.querySelector<HTMLElement>(`.w[data-i="${i}"]`);
    if (!word) return;
    const light = (on: boolean) => () => word.classList.toggle("lit", on);
    card.addEventListener("mouseenter", light(true));
    card.addEventListener("mouseleave", light(false));
    card.addEventListener("focusin", light(true));
    card.addEventListener("focusout", light(false));
    word.addEventListener("click", () => {
      card.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      card.classList.remove("flash");
      // Reading the size restarts the animation when the same card is found twice.
      void card.offsetWidth;
      card.classList.add("flash");
    });
    card.addEventListener("animationend", () => card.classList.remove("flash"));
  });
  // A phrase lights all of its words and their cards.
  for (const phrase of sentence.querySelectorAll<HTMLElement>(".phrase")) {
    const members = (phrase.dataset.words ?? "").split(",").map(Number);
    const light = (on: boolean) => () => {
      for (const i of members) {
        sentence.querySelector(`.w[data-i="${i}"]`)?.classList.toggle("lit", on);
        cards[i]?.classList.toggle("lit", on);
      }
    };
    phrase.addEventListener("mouseenter", light(true));
    phrase.addEventListener("mouseleave", light(false));
  }
}
