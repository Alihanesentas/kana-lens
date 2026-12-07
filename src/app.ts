import type { Entry } from "./dictionary";
import { groupByScript } from "./group";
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

export async function startApp(root: HTMLElement, load: () => Promise<Engine>): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = "日本語を入力 / Type Japanese text";
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const results = element("section");
  root.replaceChildren(input, status, results);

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
  input.addEventListener("input", () => {
    const words = engine.split(input.value).filter((w) => w.pos !== "記号");
    results.replaceChildren(...words.map((w) => card(w, engine.lookup(w))));
  });
}
