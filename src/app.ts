import type { Entry } from "./dictionary";
import { groupByScript } from "./group";
import type { Translate } from "./translator";
import type { Word } from "./words";

export type Engine = { split: (text: string) => Word[]; lookup: (word: Word) => Entry[] };

function element(tag: string, text = "", className = ""): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function card(word: Word, entries: Entry[]): HTMLElement {
  const node = element("article");
  const title = element("h2", word.surface);
  title.lang = "ja";
  const scripts = new Set(groupByScript(word.surface).map((s) => s.script));
  node.append(title, element("p", [...scripts].join(" + "), "script"), element("p", word.romaji, "romaji"));

  const notes = word.notes ?? [];
  if (notes.length > 0) node.append(element("p", notes.join(" · "), "grammar"));
  // An explained ending needs no dictionary lines.
  if (word.pos === "助動詞" && notes.length > 0) return node;

  const meanings = entries.flatMap((e) => e.meanings).slice(0, 3);
  if (meanings.length === 0) {
    const label = word.pos === "助動詞" ? "Grammar ending" : "No meaning found";
    node.append(element("p", label, "empty"));
  } else {
    const list = element("ul");
    list.append(...[...new Set(meanings)].map((m) => element("li", m)));
    node.append(list);
  }
  return node;
}

function sentence(text: string, words: Word[], translation?: HTMLElement): HTMLElement {
  const node = element("div", "", "sentence");
  const original = element("p", text.trim(), "original");
  original.lang = "ja";
  const romaji = words.map((w) => w.romaji).join(" ");
  node.append(original, element("p", romaji, "romaji"));
  if (translation) node.append(translation);
  return node;
}

// Translates once typing pauses; an answer for older text lands in a discarded element.
function translator(translate: Translate): (text: string) => HTMLElement {
  let last = "";
  let node = element("p");
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (text) => {
    if (text === last) return node;
    last = text;
    clearTimeout(timer);
    const target = (node = element("p", "Translating… (the first time downloads over 100 MB)", "translation"));
    if (text) {
      timer = setTimeout(async () => {
        try {
          target.textContent = await translate(text);
        } catch (error) {
          console.error(error);
          target.textContent = "Translation not available.";
          // Lets the next keystroke try again.
          if (node === target) last = "";
        }
      }, 600);
    }
    return target;
  };
}

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  translate?: Translate,
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = "日本語を入力 / Type Japanese text";
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const whole = element("div");
  const results = element("section");
  root.replaceChildren(input, status, whole, results);

  let engine: Engine;
  try {
    engine = await load();
  } catch (error) {
    console.error(error);
    status.textContent = "Could not load the dictionary. Reload the page to try again.";
    return;
  }

  status.textContent = "";
  input.disabled = false;
  const translation = translate && translator(translate);
  input.addEventListener("input", () => {
    const words = engine.split(input.value).filter((w) => w.pos !== "記号");
    const translated = translation?.(words.length > 0 ? input.value.trim() : "");
    whole.replaceChildren(...(words.length > 0 ? [sentence(input.value, words, translated)] : []));
    results.replaceChildren(...words.map((w) => card(w, engine.lookup(w))));
  });
}
