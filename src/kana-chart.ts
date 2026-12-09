import { action, element } from "./dom";
import { toRomaji } from "./romaji";
import { toKatakana } from "./script";
import type { Speak } from "./speech";

// The gojūon table: one row per consonant, empty places kept so the vowels line up.
export const KANA_ROWS: string[][] = [
  "あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも",
  "や ゆ よ", "らりるれろ", "わ   を", "ん    ",
  "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ",
].map((row) => [...row].map((c) => (c === " " ? "" : c)));

export function kanaChart(speak?: Speak): HTMLElement {
  const node = element("section", "", "chart");
  const grid = element("div", "", "grid");
  const tabs = element("div", "", "tabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Script");

  function show(katakana: boolean) {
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
  }

  ["Hiragana", "Katakana"].forEach((name, i) => tabs.append(action(name, () => show(i === 1), "toggle")));
  show(false);
  node.append(tabs, grid);
  return node;
}
