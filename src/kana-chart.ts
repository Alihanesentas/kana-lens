import { toRomaji } from "./romaji";
import type { Speak } from "./speech";

// The gojūon table: one row per consonant, empty places kept so the vowels line up.
export const KANA_ROWS: string[][] = [
  "あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも",
  "や ゆ よ", "らりるれろ", "わ   を", "ん    ",
  "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ",
].map((row) => [...row].map((c) => (c === " " ? "" : c)));

// Katakana sits 0x60 code points above hiragana.
const toKatakana = (kana: string) => String.fromCharCode(kana.charCodeAt(0) + 0x60);

export function kanaChart(speak?: Speak): HTMLElement {
  const node = document.createElement("section");
  node.className = "chart";
  const grid = document.createElement("div");
  grid.className = "grid";
  const tabs = document.createElement("div");
  tabs.className = "tabs";
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Script");

  function show(katakana: boolean) {
    tabs.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === Number(katakana))));
    grid.replaceChildren(
      ...KANA_ROWS.flat().map((hiragana) => {
        if (!hiragana) return document.createElement("span");
        const kana = katakana ? toKatakana(hiragana) : hiragana;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `kana ${katakana ? "katakana" : "hiragana"}`;
        const char = document.createElement("span");
        char.className = "char";
        char.lang = "ja";
        char.textContent = kana;
        const romaji = document.createElement("span");
        romaji.className = "romaji";
        romaji.textContent = toRomaji(hiragana);
        cell.append(char, romaji);
        if (speak) cell.addEventListener("click", () => speak(kana));
        return cell;
      }),
    );
  }

  for (const [i, name] of ["Hiragana", "Katakana"].entries()) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "toggle";
    tab.textContent = name;
    tab.addEventListener("click", () => show(i === 1));
    tabs.append(tab);
  }
  show(false);
  node.append(tabs, grid);
  return node;
}
