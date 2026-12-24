// Finds a word in a long list of saved ones by how it is written, read or what it means.
import type { SavedWord } from "./saved";
import { toHiragana } from "./script";

// A shorter list is seen at a glance.
export const ENOUGH = 8;

const plain = (text: string) => toHiragana(text.normalize("NFKC").toLowerCase()).trim();

export function matches(word: SavedWord, query: string): boolean {
  const asked = plain(query);
  if (!asked) return true;
  // Romaji is typed with or without spaces and long marks: toukyou, tokyo.
  const sound = (text: string) => plain(text).normalize("NFD").replace(/[\u0300-\u036f\s'-]/g, "");
  return [word.surface, word.reading, word.meaning].some((part) => plain(part).includes(asked)) || sound(word.romaji).includes(sound(query));
}

// A field that hides the rows, one for each word, that do not match. `remember` keeps what was typed for
// when the list is drawn again.
export function findField(words: SavedWord[], rows: HTMLElement[], query: string, remember: (query: string) => void): HTMLElement {
  const node = document.createElement("div");
  node.className = "find";
  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = "Find a saved word";
  input.setAttribute("aria-label", input.placeholder);
  input.value = query;
  const none = document.createElement("p");
  none.className = "empty";
  none.setAttribute("role", "status");
  const show = () => {
    let left = 0;
    rows.forEach((row, i) => {
      row.hidden = !matches(words[i]!, input.value);
      if (!row.hidden) left++;
    });
    none.textContent = left === 0 ? `No saved word matches “${input.value.trim()}”.` : "";
  };
  input.addEventListener("input", () => {
    remember(input.value);
    show();
  });
  show();
  node.append(input, none);
  return node;
}
