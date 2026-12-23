// The everyday kanji by the school grade that teaches them, to look into and to mark as known.
import { action, element } from "./dom";
import type { Kanji } from "./kanji";
import type { Store } from "./saved";

const KNOWN = "known-kanji";
// KANJIDIC gives 8 to the everyday kanji taught after the sixth grade.
const GRADES = [1, 2, 3, 4, 5, 6, 8];
const nameOf = (grade: number) => (grade === 8 ? "7+" : String(grade));

function knownKanji(store?: Store) {
  const known = new Set(store?.getItem(KNOWN) ?? "");
  return {
    has: (char: string) => known.has(char),
    toggle(char: string) {
      if (!known.delete(char)) known.add(char);
      try {
        store?.setItem(KNOWN, [...known].join(""));
      } catch (error) {
        // Private browsing can refuse to store; the marks still show until the page closes.
        console.error(error);
      }
    },
  };
}

export function kanjiChart(list: Kanji[], open: (char: string) => void, store?: Store): HTMLElement {
  const known = knownKanji(store);
  const byGrade = new Map(
    GRADES.map((grade) => [
      grade,
      list.filter((k) => k.grade === grade).sort((a, b) => (a.frequency ?? 9999) - (b.frequency ?? 9999)),
    ]),
  );
  const of = (grade: number) => byGrade.get(grade)!;
  const node = element("section", "", "chart");
  const tabs = element("div", "", "tabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "School grade");
  const count = element("span", "", "count");
  const cells = element("div", "", "cells");
  let grade = GRADES.find((g) => of(g).some((k) => !known.has(k.char))) ?? GRADES[0]!;
  let marking = false;

  const tally = () => (count.textContent = `${of(grade).filter((k) => known.has(k.char)).length} of ${of(grade).length} known`);

  function cell({ char, meanings }: Kanji): HTMLButtonElement {
    const button = action(char, () => {
      if (!marking) return open(char);
      known.toggle(char);
      show();
      tally();
    });
    const show = () => {
      button.classList.toggle("known", known.has(char));
      // Only while marking is the button something to switch on and off.
      if (marking) button.setAttribute("aria-pressed", String(known.has(char)));
    };
    button.lang = "ja";
    button.title = meanings.join(", ");
    show();
    return button;
  }

  function show() {
    tabs.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(GRADES[i] === grade)));
    cells.replaceChildren(...of(grade).map(cell));
    tally();
  }

  for (const g of GRADES) {
    tabs.append(action(nameOf(g), () => {
      grade = g;
      show();
    }, "toggle"));
  }
  const mark = action("Mark known", () => {
    marking = !marking;
    mark.setAttribute("aria-pressed", String(marking));
    show();
  }, "toggle");
  mark.setAttribute("aria-pressed", "false");
  const line = element("div", "", "known-line");
  line.append(count, mark);
  show();
  node.append(tabs, line, cells);
  return node;
}

// Folded away under the kana chart, and built the first time it is opened.
export function kanjiPanel(list: Kanji[], open: (char: string) => void, store?: Store): HTMLDetailsElement {
  const node = document.createElement("details");
  node.className = "kanji-chart";
  node.append(element("summary", "Kanji by school grade"));
  node.addEventListener("toggle", () => {
    if (node.open && !node.querySelector(".chart")) node.append(kanjiChart(list, open, store));
  });
  return node;
}
