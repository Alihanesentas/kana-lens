// What a flashcard shows first: the word, its meaning, its sound, or the sentence it was met in without it.
import { action, element, listenButton } from "./dom";
import type { SavedWord } from "./saved";
import type { Speak } from "./speech";

export type Way = "word" | "meaning" | "sound" | "sentence";

const NAMES: Record<Way, string> = { word: "Word", meaning: "Meaning", sound: "Sound", sentence: "Sentence" };

export function wayPicker(chosen: Way, choose: (way: Way) => void, speak?: Speak, sentences = false): HTMLElement {
  const node = element("div", "", "ways");
  node.setAttribute("role", "group");
  node.setAttribute("aria-label", "Show first");
  for (const way of Object.keys(NAMES) as Way[]) {
    if ((way === "sound" && !speak) || (way === "sentence" && !sentences)) continue;
    const button = action(NAMES[way], () => choose(way), "toggle");
    button.setAttribute("aria-pressed", String(way === chosen));
    node.append(button);
  }
  return node;
}

const GAP = "＿＿";

// The word is left out wherever it stands, and what it means tells which one is asked for.
function gapped(sentence: string, { surface, meaning }: SavedWord): Node[] {
  const line = element("span", "", "gapped");
  line.lang = "ja";
  sentence.split(surface).forEach((part, i) => {
    if (i > 0) line.append(element("span", GAP, "gap"));
    line.append(part);
  });
  return meaning ? [line, element("span", meaning, "hint")] : [line];
}

export function question(word: SavedWord, way: Way, speak?: Speak): HTMLElement {
  const front = element("p", "", "front");
  if (way === "sound" && speak) front.append(listenButton(speak, word.reading, "Listen again"));
  else if (way === "sentence" && word.sentence?.includes(word.surface)) {
    front.classList.add("by-sentence");
    front.append(...gapped(word.sentence, word));
  } else if ((way === "meaning" || way === "sentence") && word.meaning) {
    front.classList.add("by-meaning");
    front.textContent = word.meaning;
  } else {
    front.lang = "ja";
    front.textContent = word.surface;
  }
  return front;
}
