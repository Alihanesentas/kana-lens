// What stays on the device: recent texts and saved words, with review and export.
import { action, element, listenButton, withReadings } from "./dom";
import { toHiragana } from "./script";
import type { SavedWord, SavedWords, Store } from "./saved";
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
function exportWords(words: SavedWord[]) {
  const clean = (text: string) => text.replace(/[\t\n]+/g, " ");
  const rows = words.map((w) => [w.surface, toHiragana(w.reading), w.romaji, w.meaning].map(clean).join("\t"));
  const header = ["#separator:tab", "#html:false", "#columns:Word\tReading\tRomaji\tMeaning"];
  const file = new Blob([[...header, ...rows].join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "kana-lens-words.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href));
}

// Says that a word was saved and where it went, for a few seconds.
let toastShown: HTMLElement | undefined;
function toast(text: string, show: () => void) {
  toastShown?.remove();
  const node = element("div", "", "toast");
  node.setAttribute("role", "status");
  node.append(element("p", text), action("Show", () => {
    node.remove();
    show();
  }, "toggle"));
  document.body.append(node);
  toastShown = node;
  setTimeout(() => node.remove(), 4000);
}

// Saved words, under the text box, each with its reading and meaning.
export function savedPanel(saved: SavedWords, open: (text: string) => void, speak?: Speak) {
  const node = document.createElement("details");
  node.className = "saved";
  const summary = element("summary");
  // While reviewing: the words still to answer, whether the answer is showing,
  // and whether the review began with no word due.
  let review: { queue: SavedWord[]; revealed: boolean; nothingDue?: boolean } | undefined;

  function listView(words: SavedWord[]): HTMLElement[] {
    const list = element("ul");
    for (const word of words) {
      const row = element("li");
      const name = action("", () => open(word.surface), "word");
      name.lang = "ja";
      name.append(...withReadings(word.surface, word.reading));
      const remove = action("×", () => saved.remove(word.surface), "remove");
      remove.setAttribute("aria-label", `Remove ${word.surface}`);
      row.append(name, element("span", word.romaji, "romaji"), element("span", word.meaning, "meaning"), remove);
      list.append(row);
    }
    const due = saved.due().length;
    const buttons = element("div", "", "tools");
    buttons.append(
      element("span", due > 0 ? `${due} due` : "None due", "due"),
      action("Export", () => exportWords(saved.list()), "toggle"),
      action("Review", () => startReview(false), "toggle"),
    );
    return [buttons, list];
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
    const front = element("p", "", "front");
    front.lang = "ja";
    if (state.revealed) front.append(...withReadings(word.surface, word.reading));
    else front.textContent = word.surface;
    const count = element("p", `${state.queue.length} left`, "count");
    const controls = element("div", "", "controls");
    if (!state.revealed) {
      controls.append(action("Show answer", () => {
        state.revealed = true;
        render();
      }, "primary"));
      view.append(count, front, controls, close);
      return view;
    }
    const answer = element("div", "", "answer");
    answer.append(element("p", word.romaji, "romaji"), element("p", word.meaning, "meaning"));
    if (speak) answer.append(listenButton(speak, word.reading, `Listen to ${word.surface}`));
    controls.append(action("Again", next(false)), action("Got it", next(true), "primary"));
    view.append(count, front, answer, controls, close);
    return view;
  }

  // Only the words that are due, unless all are asked for.
  function startReview(all: boolean) {
    const queue = all ? saved.list() : saved.due();
    review = { queue: [...queue], revealed: false, nothingDue: queue.length === 0 };
    render();
  }

  function render() {
    const words = saved.list();
    node.hidden = words.length === 0;
    summary.textContent = `Saved words (${words.length})`;
    node.replaceChildren();
    if (words.length === 0 && !review) return;
    node.append(summary);
    if (review) {
      node.append(reviewView(review));
      // The next answer is one key press away.
      node.querySelector<HTMLButtonElement>(".review button.primary, .review button.close")?.focus({ preventScroll: true });
    } else if (words.length > 0) node.append(...listView(words));
  }

  let count = saved.list().length;
  saved.onChange(() => {
    const words = saved.list();
    if (words.length > count && words[0]) {
      toast(`${words[0].surface} saved to Saved words`, () => {
        node.open = true;
        node.scrollIntoView?.({ behavior: "smooth", block: "start" });
      });
    }
    count = words.length;
    render();
  });
  render();
  return { node };
}
