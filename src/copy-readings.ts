// The sentence with its readings in brackets, 漢字(かんじ), to paste where furigana cannot be shown: notes,
// a message or homework.
import { action } from "./dom";
import { furigana } from "./furigana";
import type { Word } from "./words";

export function textWithReadings(text: string, words: Word[]): string {
  let written = "";
  let at = 0;
  for (const word of words) {
    const found = text.indexOf(word.surface, at);
    if (found < 0) continue;
    written += text.slice(at, found);
    written += furigana(word.surface, word.reading).map((part) => (part.ruby ? `${part.text}(${part.ruby})` : part.text)).join("");
    at = found + word.surface.length;
  }
  return written + text.slice(at);
}

const SHOWN = 2000;

export function copyButton(text: string, words: Word[], copy = (written: string) => navigator.clipboard.writeText(written)): HTMLButtonElement {
  const say = (label: string) => {
    button.textContent = label;
    setTimeout(() => (button.textContent = "Copy"), SHOWN);
  };
  const button = action("Copy", async () => {
    try {
      await copy(textWithReadings(text, words));
      say("Copied");
    } catch (error) {
      console.error(error);
      say("Could not copy");
    }
  }, "toggle");
  button.title = "Copy the sentence with its readings";
  button.setAttribute("aria-live", "polite");
  return button;
}
