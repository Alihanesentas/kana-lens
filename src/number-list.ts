import { element, listenButton } from "./dom";
import { numbersIn } from "./numbers";
import type { Speak } from "./speech";

// How the prices, dates and counted things of a text are said, one to a row.
export function numberList(text: string, speak?: Speak): HTMLElement | undefined {
  const notes = numbersIn(text);
  const once = notes.filter((note, i) => notes.findIndex((n) => n.text === note.text) === i);
  if (once.length === 0) return undefined;
  const list = element("ul", "", "numbers");
  list.setAttribute("aria-label", "Numbers");
  for (const { text: written, reading, romaji, meaning } of once) {
    const row = element("li");
    const number = element("span", written, "number-text");
    const kana = element("span", reading, "reading");
    number.lang = kana.lang = "ja";
    row.append(number, kana, element("span", romaji, "romaji"), element("span", meaning, "meaning"));
    if (speak) row.append(listenButton(speak, reading, `Listen to ${written}`));
    list.append(row);
  }
  return list;
}
