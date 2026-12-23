import { action, element } from "./dom";
import { kanaQuiz } from "./kana-quiz";
import { KANA_ROWS } from "./kana-rows";
import { toRomaji } from "./romaji";
import type { Store } from "./saved";
import { toKatakana } from "./script";
import type { Speak } from "./speech";

export { KANA_ROWS };

export function kanaChart(speak?: Speak, store?: Store): HTMLElement {
  const node = element("section", "", "chart");
  const grid = element("div", "", "grid");
  const tabs = element("div", "", "tabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Script");

  let inKatakana = false;
  let quiz: HTMLElement | undefined;
  // The quiz takes the place of the chart, so its answers are not in view.
  const practise = action("Practise", () => {
    if (!quiz) return startQuiz();
    quiz.replaceWith(grid);
    quiz = undefined;
    practise.setAttribute("aria-pressed", "false");
  }, "toggle practise");
  practise.setAttribute("aria-pressed", "false");
  function startQuiz() {
    const next = kanaQuiz({ katakana: inKatakana, store, speak });
    (quiz ?? grid).replaceWith(next);
    quiz = next;
    practise.setAttribute("aria-pressed", "true");
  }

  function show(katakana: boolean) {
    inKatakana = katakana;
    tabs.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === Number(katakana))));
    grid.replaceChildren(
      ...KANA_ROWS.flat().map((hiragana) => {
        if (!hiragana) return element("span");
        const kana = katakana ? toKatakana(hiragana) : hiragana;
        const cell = action("", () => speak?.(kana), `kana ${katakana ? "katakana" : "hiragana"}`);
        const char = element("span", kana, "char");
        char.lang = "ja";
        cell.append(char, element("span", toRomaji(hiragana), "romaji"));
        return cell;
      }),
    );
    if (quiz) startQuiz();
  }

  ["Hiragana", "Katakana"].forEach((name, i) => tabs.append(action(name, () => show(i === 1), "toggle")));
  show(false);
  node.append(practise, tabs, grid);
  return node;
}
