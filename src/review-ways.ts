// What a flashcard shows first: the word, its meaning or its sound.
import { action, element, listenButton } from "./dom";
import type { SavedWord } from "./saved";
import type { Speak } from "./speech";

export type Way = "word" | "meaning" | "sound";

const NAMES: Record<Way, string> = { word: "Word", meaning: "Meaning", sound: "Sound" };

export function wayPicker(chosen: Way, choose: (way: Way) => void, speak?: Speak): HTMLElement {
  const node = element("div", "", "ways");
  node.setAttribute("role", "group");
  node.setAttribute("aria-label", "Show first");
  for (const way of Object.keys(NAMES) as Way[]) {
    if (way === "sound" && !speak) continue;
    const button = action(NAMES[way], () => choose(way), "toggle");
    button.setAttribute("aria-pressed", String(way === chosen));
    node.append(button);
  }
  return node;
}

export function question(word: SavedWord, way: Way, speak?: Speak): HTMLElement {
  const front = element("p", "", "front");
  if (way === "sound" && speak) front.append(listenButton(speak, word.reading, "Listen again"));
  else if (way === "meaning" && word.meaning) {
    front.classList.add("by-meaning");
    front.textContent = word.meaning;
  } else {
    front.lang = "ja";
    front.textContent = word.surface;
  }
  return front;
}
