// Small helpers for building the page.
import { furigana } from "./furigana";
import { groupByScript } from "./group";
import type { Speak } from "./speech";

export function element(tag: string, text = "", className = ""): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Kanji with their reading above; kana coloured by script.
export function withReadings(surface: string, reading: string): Node[] {
  return furigana(surface, reading).flatMap((part) => {
    if (!part.ruby) return groupByScript(part.text).map((s) => element("span", s.text, s.script));
    const ruby = element("ruby", part.text, "kanji");
    ruby.append(element("rt", part.ruby));
    return [ruby];
  });
}

const SPEAKER =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

export function listenButton(speak: Speak, text: string, label: string): HTMLButtonElement {
  const button = action("", (event) => {
    event.stopPropagation();
    speak(text);
  }, "listen");
  button.innerHTML = SPEAKER;
  button.setAttribute("aria-label", label);
  button.title = `${label}. Press again for slower.`;
  return button;
}

const SVG = "http://www.w3.org/2000/svg";

export function svgElement(tag: string, attributes: Record<string, string>): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

export function action(label: string, run: (event: MouseEvent) => void, className = ""): HTMLButtonElement {
  const button = element("button", label, className) as HTMLButtonElement;
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}
