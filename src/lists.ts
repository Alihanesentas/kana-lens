// What stays on the device: recent texts and saved words, with review, export and backup.
import { ENOUGH, findField } from "./find-saved";
import { action, element, listenButton, withReadings } from "./dom";
import type { SaveFile } from "./files";
import { question, wayPicker, type Way } from "./review-ways";
import { learnedSoFar, takeUp } from "./progress";
import { backup, learnedIn, readBackup, type Removed, type SavedWord, type SavedWords, type Store } from "./saved";
import { toHiragana } from "./script";
import { seenIn } from "./seen-in";
import type { Speak } from "./speech";

const RECENT = "recent";

// Texts read before, kept on the device and offered while the box is empty.
export function recentTexts(store: Store, open: (text: string) => void) {
  const node = element("div", "", "recent");
  let texts: string[] = [];
  try {
    const saved: unknown = JSON.parse(store.getItem(RECENT) ?? "[]");
    if (Array.isArray(saved)) texts = saved.filter((t): t is string => typeof t === "string");
  } catch {
    // A broken entry is replaced by the next text kept.
  }
  let empty = true;

  function render() {
    node.replaceChildren();
    if (!empty || texts.length === 0) return;
    const list = element("div", "", "list");
    list.append(...texts.map((text) => action(text, () => open(text))));
    list.querySelectorAll("button").forEach((b) => (b.lang = "ja"));
    node.append(element("p", "Recent", "label"), list);
  }

  render();
  return {
    node,
    showFor(text: string) {
      empty = text.trim() === "";
      render();
    },
    keep(text: string) {
      texts = [text, ...texts.filter((t) => t !== text)].slice(0, 8);
      try {
        store.setItem(RECENT, JSON.stringify(texts));
      } catch (error) {
        // Private browsing can refuse to store; the list still works until the page closes.
        console.error(error);
      }
      render();
    },
  };
}

// A tab-separated file with the header lines Anki reads, one note per word.
function ankiFile(words: SavedWord[]): string {
  const clean = (text: string) => text.replace(/[\t\n]+/g, " ");
  const inSentences = words.some((w) => w.sentence);
  const rows = words.map((w) =>
    [w.surface, toHiragana(w.reading), w.romaji, w.meaning, ...(inSentences ? [w.sentence ?? ""] : [])].map(clean).join("\t"),
  );
  const header = ["#separator:tab", "#html:false", `#columns:Word\tReading\tRomaji\tMeaning${inSentences ? "\tSentence" : ""}`];
  return [...header, ...rows].join("\n") + "\n";
}

// A short message at the bottom of the screen for a few seconds, such as where a saved word went.
let toastShown: HTMLElement | undefined;
function toast(text: string, press?: () => void, label = "Show") {
  toastShown?.remove();
  const node = element("div", "", "toast");
  node.setAttribute("role", "status");
  node.append(element("p", text));
  if (press) {
    node.append(action(label, () => {
      node.remove();
      press();
    }, "toggle"));
  }
  document.body.append(node);
  toastShown = node;
  setTimeout(() => node.remove(), press ? 10_000 : 4000);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Saved words, under the text box, each with its reading and meaning.
export function savedPanel(saved: SavedWords, open: (text: string) => void, saveFile: SaveFile, speak?: Speak, store?: Store, relearned: () => void = () => {}) {
  const node = document.createElement("details");
  node.className = "saved";
  const summary = element("summary");

  const keep = (name: string, text: string, type: string) =>
    saveFile(name, text, type).catch((error) => {
      console.error(error);
      toast("The file could not be saved.");
    });
  // A backup is read from a file picked by the reader; a new phone starts with nothing saved.
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.hidden = true;
  picker.addEventListener("change", async () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    const text = await file.text();
    const words = readBackup(text);
    if (!words) return toast("That file is not a Kana Lens backup.");
    const added = saved.restore(words);
    const learned = store ? takeUp(store, learnedIn(text)) : false;
    if (learned) relearned();
    if (added > 0) toast(`${plural(added, "word")} restored${learned ? ", and what you had learned" : ""}.`);
    else toast(learned ? "What you had learned is restored." : "Every word in the backup is already here.");
  });
  const backupButton = () =>
    action("Back up", () => void keep("kana-lens-backup.json", backup(saved.list(), store && learnedSoFar(store)), "application/json"), "toggle");
  const restoreButton = () => action("Restore", () => picker.click(), "toggle");
  // While reviewing: the words still to answer, whether the answer is showing,
  // and whether the review began with no word due.
  let review: { queue: SavedWord[]; revealed: boolean; nothingDue?: boolean } | undefined;
  let way: Way = "word";
  // The word last played on its own, so drawing the panel again does not repeat it.
  let played: SavedWord | undefined;

  // The × is small, and a slip would cost what was learned of the word.
  const offerBack = (removed?: Removed) => {
    if (removed && saved.kept()) toast(`${removed.word.surface} removed`, () => saved.putBack(removed), "Undo");
  };

  let query = "";

  // The row of each word is kept, as drawing a thousand again for one saved word takes a while.
  const rows = new WeakMap<SavedWord, HTMLElement>();

  function rowOf(word: SavedWord): HTMLElement {
    let row = rows.get(word);
    if (!row) {
      row = element("li");
      const name = action("", () => open(word.surface), "word");
      name.lang = "ja";
      name.append(...withReadings(word.surface, word.reading));
      const remove = action("×", () => {
        const buttons = () => [...node.querySelectorAll<HTMLElement>("li:not([hidden]) button.remove")];
        const at = buttons().indexOf(remove);
        const removed = saved.remove(word.surface);
        // The keyboard goes on to the next word.
        const left = buttons();
        (left[at] ?? left[at - 1] ?? summary).focus({ preventScroll: true });
        offerBack(removed);
      }, "remove");
      remove.setAttribute("aria-label", `Remove ${word.surface}`);
      row.append(name, element("span", word.romaji, "romaji"), element("span", word.meaning, "meaning"), remove);
      rows.set(word, row);
    }
    // Looking for a word may have hidden it.
    row.hidden = false;
    return row;
  }

  function listView(words: SavedWord[]): HTMLElement[] {
    const list = element("ul");
    list.append(...words.map(rowOf));
    const due = saved.due().length;
    const buttons = element("div", "", "tools");
    buttons.append(
      element("span", due > 0 ? `${due} due` : "None due", "due"),
      action("Export", () => void keep("kana-lens-words.txt", ankiFile(saved.list()), "text/plain"), "toggle"),
      backupButton(),
      restoreButton(),
      action("Review", () => startReview(false), "toggle"),
    );
    buttons.querySelector("button")!.title = "A file for Anki";
    if (words.length <= ENOUGH) return [buttons, list];
    const find = findField(words, [...list.children] as HTMLElement[], query, (typed) => (query = typed));
    return [buttons, find, list];
  }

  function emptyView(): HTMLElement[] {
    const buttons = element("div", "", "tools");
    if (store && learnedSoFar(store)) buttons.append(backupButton());
    buttons.append(restoreButton());
    return [element("p", "Words saved from a card are listed here.", "empty"), buttons];
  }

  // Tomorrow, or in so many days.
  function whenNext(): string {
    const next = saved.next();
    if (next === undefined) return "";
    const days = Math.max(1, Math.ceil((next - Date.now()) / (24 * 60 * 60 * 1000)));
    return days === 1 ? "The next word comes up tomorrow." : `The next word comes up in ${days} days.`;
  }

  function reviewView(state: NonNullable<typeof review>): HTMLElement {
    // Saving the answer redraws the panel, so the queue moves on first.
    const next = (knew: boolean) => () => {
      const [first, ...rest] = state.queue;
      if (!first) return;
      state.queue = knew ? rest : [...rest, first];
      state.revealed = false;
      saved.answer(first.surface, knew);
    };
    const view = element("div", "", "review");
    view.setAttribute("aria-live", "polite");
    const close = action("Close", () => {
      review = undefined;
      render();
    }, "close");
    const word = state.queue[0];
    // 1 and 2 answer like the buttons; Escape leaves.
    view.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close.click();
      else if (state.revealed && event.key === "1") next(false)();
      else if (state.revealed && event.key === "2") next(true)();
    });
    if (!word && state.nothingDue) {
      const note = element("p", `Nothing to review now. ${whenNext()}`.trim(), "done");
      view.append(note, action("Review all", () => startReview(true), "primary"), close);
      return view;
    }
    if (!word) {
      view.append(element("p", `All done. ${whenNext()}`.trim(), "done"), close);
      return view;
    }
    const count = element("p", `${state.queue.length} left`, "count");
    const controls = element("div", "", "controls");
    if (!state.revealed) {
      controls.append(action("Show answer", () => {
        state.revealed = true;
        render();
      }, "primary"));
      const ways = wayPicker(way, (chosen) => {
        way = chosen;
        played = undefined;
        render();
      }, speak, saved.list().some((w) => w.sentence));
      view.append(ways, count, question(word, way, speak), controls, close);
      if (way === "sound" && played !== word) speak?.(word.reading);
      played = word;
      return view;
    }
    played = undefined;
    const front = element("p", "", "front");
    front.lang = "ja";
    front.append(...withReadings(word.surface, word.reading));
    const answer = element("div", "", "answer");
    answer.append(element("p", word.romaji, "romaji"), element("p", word.meaning, "meaning"));
    if (word.sentence) answer.append(seenIn(word.sentence, word.surface));
    if (speak) answer.append(listenButton(speak, word.reading, `Listen to ${word.surface}`));
    controls.append(action("Again", next(false)), action("Got it", next(true), "primary"));
    view.append(count, front, answer, controls, close);
    return view;
  }

  // Only the words that are due, unless all are asked for.
  function startReview(all: boolean) {
    const queue = all ? saved.list() : saved.due();
    played = undefined;
    review = { queue: [...queue], revealed: false, nothingDue: queue.length === 0 };
    render();
  }

  function render() {
    const words = saved.list();
    // Drawn again because of something pressed elsewhere, the review leaves the keyboard there.
    const active = document.activeElement;
    const elsewhere = active && active !== document.body && !node.contains(active);
    summary.textContent = `Saved words (${words.length})`;
    node.replaceChildren(summary, picker);
    if (review) {
      node.append(reviewView(review));
      // The next answer is one key press away.
      if (!elsewhere) node.querySelector<HTMLButtonElement>(".review button.primary, .review button.close")?.focus({ preventScroll: true });
    } else node.append(...(words.length > 0 ? listView(words) : emptyView()));
  }

  saved.onChange((added, removed) => {
    if (!saved.kept()) toast("This device does not store the saved words: they last until the page closes.");
    // A press on the bookmark of a card is taken back with another, but for what was learned.
    else if (removed?.word.box !== undefined) offerBack(removed);
    else if (added) {
      toast(`${added.surface} saved to Saved words`, () => {
        node.open = true;
        node.scrollIntoView?.({ behavior: "smooth", block: "start" });
      });
    }
    render();
  });
  render();
  return { node };
}
