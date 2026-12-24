// Words that mean something of their own together: 営業時間 is opening hours, 気をつける to be careful.
import type { Entry } from "./dictionary";
import { action, element, listenButton, withReadings } from "./dom";
import { showSaved } from "./save-all";
import { toRomaji } from "./romaji";
import type { SavedWord } from "./saved";
import type { SavedHere } from "./seen-in";
import { toKatakana } from "./script";
import type { Speak } from "./speech";
import type { Word } from "./words";

export type Expression = { text: string; written: string; entry: Entry };

// Longer than this in words there is hardly anything in the dictionary.
const LONGEST = 8;

const isGrammar = (word: Word) => word.pos === "助詞" || word.pos === "助動詞";

// Nothing starts with an ending, a particle or a helper such as こと and いる.
const canStart = (word: Word) => !isGrammar(word) && word.detail !== "非自立" && word.detail !== "接尾";

// A word with only its endings after it is no expression, though it may be spelled like one: しない is
// not 市内, and 今日は no greeting when something follows.
const isBare = (members: Word[]) => {
  const [first, ...rest] = members;
  return ["動詞", "名詞", "副詞", "形容詞"].includes(first!.pos) && rest.every((w) => isGrammar(w) || w.detail === "非自立" || (w.pos === "動詞" && w.detail === "接尾")) && rest.length < 3;
};

// 何時から asks from what time, and is not いつから; その方が compares, and speaks of nobody.
const isAsked = (members: Word[], next?: Word) => {
  const text = members.map((w) => w.surface).join("");
  return text.startsWith("何時") || (/^[こそあど]の方$/.test(text) && next?.surface === "が");
};

export function expressionsIn(words: Word[], lookup: (word: Word) => Entry[]): Expression[] {
  const found: Expression[] = [];
  let i = 0;
  while (i < words.length) {
    const match = canStart(words[i]!) ? longestFrom(words, i, lookup) : undefined;
    if (match) found.push(match.expression);
    i = match ? match.next : i + 1;
  }
  return found.filter((e, n) => found.findIndex((other) => other.entry === e.entry) === n);
}

function longestFrom(words: Word[], from: number, lookup: (word: Word) => Entry[]) {
  // Nothing means something together over a comma or a bracket.
  const mark = words.slice(from, from + LONGEST).findIndex((word) => word.mark);
  const until = mark < 0 ? from + LONGEST : from + mark + 1;
  for (let to = Math.min(until, words.length); to > from + 1; to--) {
    const members = words.slice(from, to);
    if (isBare(members) || isAsked(members, words[to])) continue;
    const last = members.at(-1)!;
    const before = members.slice(0, -1).map((w) => w.surface).join("");
    const text = before + last.surface;
    // As it stands first, then with its last word in the dictionary form: 気をつけ → 気をつける.
    for (const written of new Set([text, before + last.base])) {
      const entry = lookup({ surface: written, base: written, reading: "", romaji: "", pos: "名詞" })[0];
      if (entry) return { next: to, expression: { text, written, entry } };
    }
  }
  return undefined;
}

type Tools = { speak?: Speak; saved?: SavedHere };

export function expressionList(words: Word[], lookup: (word: Word) => Entry[], { speak, saved }: Tools = {}): HTMLElement | undefined {
  const found = expressionsIn(words, lookup);
  if (found.length === 0) return undefined;
  const list = element("ul", "", "expressions");
  list.setAttribute("aria-label", "Words that belong together");
  for (const { text, written, entry } of found) {
    const kana = entry.kana[0] ?? written;
    const meaning = entry.meanings[0] ?? "";
    const row = element("li");
    const name = element("span", "", "written");
    name.lang = "ja";
    name.append(...withReadings(written, toKatakana(kana)));
    row.append(name, element("span", meaning, "meaning"));
    const tools = element("div", "", "tools");
    if (saved) tools.append(saveButton(saved, { surface: written, reading: toKatakana(kana), romaji: toRomaji(kana), meaning }, text));
    if (speak) tools.append(listenButton(speak, kana, `Listen to ${written}`));
    if (tools.childElementCount > 0) row.append(tools);
    list.append(row);
  }
  return list;
}

function saveButton(saved: SavedHere, word: SavedWord, text: string): HTMLButtonElement {
  const button = action("Save", () => {
    saved.toggle(word, text);
    showSaved(button, saved);
  }, "toggle");
  button.setAttribute("aria-label", `Save ${word.surface}`);
  button.dataset.save = word.surface;
  showSaved(button, saved);
  return button;
}
