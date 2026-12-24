// The kanji the reader marked as known, and the furigana left out over them.
import { action } from "./dom";
import type { Store } from "./saved";

const KNOWN = "known-kanji";
const ONLY_NEW = "furigana-only-new";

export type KnownKanji = ReturnType<typeof makeKnown>;

function makeKnown(store?: Store) {
  // Kept here only where the store refuses, as private browsing can.
  let refused: string | undefined;
  const all = () => refused ?? store?.getItem(KNOWN) ?? "";
  const listeners: (() => void)[] = [];
  return {
    has: (char: string) => all().includes(char),
    some: () => all() !== "",
    toggle(char: string) {
      const known = new Set(all());
      if (!known.delete(char)) known.add(char);
      const next = [...known].join("");
      try {
        if (!store) throw new Error("There is no store.");
        store.setItem(KNOWN, next);
        refused = undefined;
      } catch (error) {
        if (store) console.error(error);
        refused = next;
      }
      listeners.forEach((listener) => listener());
    },
    // After something else has changed what is stored: a backup or another tab.
    refresh: () => listeners.forEach((listener) => listener()),
    onChange: (listener: () => void) => void listeners.push(listener),
  };
}

// One for each store, so that the chart and the cards speak of the same.
const shared = new WeakMap<Store, KnownKanji>();
export function knownKanji(store?: Store): KnownKanji {
  if (!store) return makeKnown();
  let known = shared.get(store);
  if (!known) shared.set(store, (known = makeKnown(store)));
  return known;
}

// Marks the readings over nothing but known kanji. 々 repeats the one before it.
export function markReadings(root: HTMLElement, known: KnownKanji) {
  const all = known.some();
  root.querySelectorAll("ruby").forEach((ruby) => {
    const kanji = [...(ruby.firstChild?.textContent ?? "")].filter((char) => char !== "々");
    ruby.classList.toggle("known", all && kanji.length > 0 && kanji.every(known.has));
  });
}

// Whether readings are shown over new kanji only, which the reader chooses once for every sentence.
export function onlyNewToggle(root: HTMLElement, known: KnownKanji, store?: Store) {
  const chosen = () => root.classList.contains("only-new");
  if (store?.getItem(ONLY_NEW)) root.classList.add("only-new");
  const buttons = () => root.querySelectorAll<HTMLButtonElement>("[data-only-new]");
  const show = (button: HTMLButtonElement) => {
    button.hidden = !known.some();
    button.setAttribute("aria-pressed", String(chosen()));
  };
  known.onChange(() => {
    markReadings(root, known);
    root.querySelectorAll<HTMLElement>("[data-known]").forEach((button) => showKnown(button, known));
    buttons().forEach(show);
  });
  return () => {
    const button = action("New only", () => {
      root.classList.toggle("only-new");
      try {
        store?.setItem(ONLY_NEW, chosen() ? "1" : "");
      } catch (error) {
        console.error(error);
      }
      buttons().forEach(show);
    }, "toggle");
    button.title = "Furigana only over kanji not marked as known";
    button.dataset.onlyNew = "";
    show(button);
    return button;
  };
}

const showKnown = (button: HTMLElement, known: KnownKanji) => button.setAttribute("aria-pressed", String(known.has(button.dataset.known!)));

export function knownButton(char: string, known: KnownKanji): HTMLButtonElement {
  const button = action("Known", (event) => {
    // The card around it closes when it is clicked.
    event.stopPropagation();
    known.toggle(char);
    showKnown(button, known);
  }, "toggle known-toggle");
  button.setAttribute("aria-label", `I know ${char}`);
  button.dataset.known = char;
  showKnown(button, known);
  return button;
}
