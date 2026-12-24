// Every meaning the dictionary has for what is written, under the few a card has room for: はし is a
// bridge, but also chopsticks and an edge.
import type { Entry } from "./dictionary";
import { element } from "./dom";

// As many as a card shows.
const SHOWN = 3;

export function moreMeanings(entries: Entry[], said = ""): HTMLElement | undefined {
  const count = entries.reduce((sum, entry) => sum + entry.meanings.length, 0);
  if (count <= SHOWN && entries.length < 2) return undefined;
  const node = element("details", "", "meanings");
  // The card around it closes when it is clicked.
  node.addEventListener("click", (event) => event.stopPropagation());
  node.append(element("summary", `All ${count} meanings`));
  for (const { kanji, kana, meanings } of entries) {
    // 嘴 is くちばし first of all, but it is listed under はし for being read so too.
    const reading = kana.includes(said) ? said : (kana[0] ?? "");
    const entry = element("div", "", "entry");
    const written = element("p", "", "written");
    written.lang = "ja";
    written.append(element("span", kanji[0] ?? reading, "word"));
    if (kanji[0]) written.append(element("span", reading, "kana"));
    const list = element("ol");
    list.append(...meanings.map((meaning) => element("li", meaning)));
    entry.append(written, list);
    node.append(entry);
  }
  return node;
}
