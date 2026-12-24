// The word cards and what they open to: forms, kanji and stroke order.
import { conjugate, type Form } from "./conjugate";
import type { Entry } from "./dictionary";
import { action, element, listenButton, svgElement, withReadings } from "./dom";
import { moreMeanings } from "./more-meanings";
import { groupByScript } from "./group";
import type { Kanji } from "./kanji";
import { moreForms } from "./more-forms";
import { knownButton, type KnownKanji } from "./known-kanji";
import { toRomaji } from "./romaji";
import { pairOf, pairTable } from "./verb-pairs";
import type { SavedHere } from "./seen-in";
import { showSaved } from "./save-all";
import { scriptOf } from "./script";
import type { Speak } from "./speech";
import type { LoadStrokes, Strokes } from "./strokes";
import type { Compounds } from "./compounds";
import type { LoadRest } from "./rest-words";
import type { Word } from "./words";
import { writeButton } from "./writing";

export type Engine = {
  split: (text: string) => Word[];
  lookup: (word: Word) => Entry[];
  // `all` is every kanji there is, for the chart by school grade.
  kanji?: ((char: string) => Kanji | undefined) & { all?: Kanji[] };
  strokes?: LoadStrokes;
  // Japanese words for an English one, best first.
  find?: (english: string) => Entry[];
  // Has `lookup` know more of the words it finds nothing for, if there is more to know.
  rest?: LoadRest;
  compounds?: Compounds;
  known?: KnownKanji;
};

const BOOKMARK =
  '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
  '<path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';

function saveButton(saved: SavedHere, word: Word, meaning: string): HTMLButtonElement {
  const button = action("", (event) => {
    event.stopPropagation();
    saved.toggle({ surface: word.surface, reading: word.reading, romaji: word.romaji, meaning });
    showSaved(button, saved);
  }, "save");
  button.innerHTML = BOOKMARK;
  button.setAttribute("aria-label", `Save ${word.surface}`);
  button.title = "Save word";
  button.dataset.save = word.surface;
  showSaved(button, saved);
  return button;
}

// Word and reading on top; meanings, grammar and scripts below the line.
export function card(word: Word, entries: Entry[], kind: string, speak?: Speak, saved?: SavedHere): HTMLElement {
  const node = element("article");
  const segments = groupByScript(word.surface);
  const title = element("h2");
  title.lang = "ja";
  title.append(...withReadings(word.surface, word.reading));
  const line = element("div", "", "word");
  line.append(title);
  if (speak) line.append(listenButton(speak, word.spoken ?? word.surface, `Listen to ${word.surface}`));
  const firstMeaning = entries.flatMap((e) => e.meanings)[0] ?? word.meaning ?? word.notes?.[0] ?? "";
  if (saved) line.append(saveButton(saved, word, firstMeaning));
  const head = element("div", "", "head");
  head.append(line, element("p", word.romaji, "romaji"), element("p", kind, "class"));
  const body = element("div", "", "body");
  node.append(head, body);
  const scripts = element("p", [...new Set(segments.map((s) => s.script))].filter((s) => s !== "other").join(" + "), "script");

  const notes = word.notes ?? [];
  if (notes.length > 0) body.append(element("p", notes.join(" · "), "grammar"));
  // An explained ending needs no dictionary lines, nor does て, which is not the って of "you said".
  if (notes.length > 0 && (word.pos === "助動詞" || word.detail === "接続助詞")) {
    body.append(scripts);
    return node;
  }

  const meanings = entries.flatMap((e) => e.meanings).slice(0, 3);
  if (meanings.length === 0 && word.meaning) meanings.push(word.meaning);
  if (meanings.length === 0) {
    const label = word.pos === "助動詞" ? "Grammar ending" : "No meaning found";
    body.prepend(element("p", label, "empty"));
  } else {
    const list = element("ul");
    list.append(...[...new Set(meanings)].map((m) => element("li", m)));
    body.prepend(list);
  }
  body.append(scripts);
  return node;
}

// The kanji drawn one stroke after another over a faint copy of itself, each stroke numbered where it starts.
function strokeDrawing(char: string, { paths, numbers: places }: Strokes): SVGElement {
  const svg = svgElement("svg", {
    viewBox: "0 0 109 109",
    class: "strokes",
    role: "img",
    "aria-label": `Stroke order of ${char}, ${paths.length} strokes`,
  });
  const ghost = svgElement("g", { class: "ghost" });
  const ink = svgElement("g", { class: "ink" });
  const numbers = svgElement("g", { class: "numbers" });
  paths.forEach((d, i) => {
    ghost.append(svgElement("path", { d }));
    const stroke = svgElement("path", { d, pathLength: "1" });
    stroke.style.setProperty("--i", String(i));
    ink.append(stroke);
    const place = places[i];
    if (!place) return;
    const number = svgElement("text", { x: String(place[0]), y: String(place[1]) });
    number.textContent = String(i + 1);
    number.style.setProperty("--i", String(i));
    numbers.append(number);
  });
  svg.append(ghost, ink, numbers);
  return svg;
}

// A new drawing restarts the animation.
function strokeButton(char: string, found: Strokes): HTMLButtonElement {
  const draw = action("", (event) => {
    event.stopPropagation();
    draw.replaceChildren(strokeDrawing(char, found));
  }, "draw");
  draw.setAttribute("aria-label", `Play the stroke order of ${char} again`);
  draw.title = "Play again";
  draw.append(strokeDrawing(char, found));
  return draw;
}

function taught(grade?: number): string | undefined {
  if (grade === undefined) return undefined;
  if (grade <= 6) return `school grade ${grade}`;
  return grade === 8 ? "secondary school" : "used in names";
}

function kanjiPart(char: string, kanji?: Kanji, speak?: Speak, strokes?: LoadStrokes): HTMLElement {
  const node = element("li");
  const big = element("span", char, "char");
  big.lang = "ja";
  strokes?.(char).then((found) => {
    if (!found?.paths.length) return;
    big.replaceWith(strokeButton(char, found));
    info.append(writeButton(char, found, node));
  });
  const info = element("div");
  if (!kanji) {
    info.append(element("p", "No details for this character", "empty"));
  } else {
    const readings = element("p", "", "readings");
    readings.lang = "ja";
    // KANJIDIC marks the kana ending of a reading with a dot: た.べる.
    [...kanji.on, ...kanji.kun].forEach((reading, i) => {
      if (i > 0) readings.append("、");
      const [stem, ending] = reading.split(".");
      readings.append(stem!);
      if (ending) readings.append(element("span", ending, "okurigana"));
    });
    const facts = [`${kanji.strokes} strokes`, taught(kanji.grade), kanji.frequency && `#${kanji.frequency} by frequency`];
    info.append(
      element("p", kanji.meanings.join(", "), "meaning"),
      readings,
      element("p", facts.filter(Boolean).join(" · "), "strokes"),
    );
  }
  node.append(big, info);
  // Dots and dashes in KANJIDIC readings mark where the kana ending starts.
  const sounds = kanji ? [...kanji.on, ...kanji.kun].map((r) => r.replace(/[.\-]/g, "")) : [];
  if (speak && sounds.length > 0) node.append(listenButton(speak, sounds.join("、"), `Listen to the readings of ${char}`));
  return node;
}

// A small ya, yu or yo is read together with the kana before it: きゃ.
const GLIDE = /^[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]$/;

// The characters of a word that can be looked into: each kanji, and each kana sound.
export function characters(surface: string): string[] {
  const found: string[] = [];
  for (const char of surface) {
    const script = scriptOf(char);
    if (script === "other") continue;
    const last = found.at(-1);
    if (last && GLIDE.test(char) && scriptOf(last) !== "kanji" && [...last].length === 1) found[found.length - 1] = last + char;
    else found.push(char);
  }
  return found;
}

const MARKS: Record<string, [string, string]> = {
  っ: ["small tsu", "doubles the next consonant"],
  ッ: ["small tsu", "doubles the next consonant"],
  ー: ["long vowel mark", "lengthens the vowel before it"],
};

function kanaPart(sound: string, speak?: Speak, strokes?: LoadStrokes): HTMLElement {
  const node = element("li");
  const big = element("span", sound, "char");
  big.lang = "ja";
  const info = element("div");
  const mark = MARKS[sound];
  const script = scriptOf([...sound][0]!);
  info.append(
    element("p", mark ? mark[0] : toRomaji(sound), "meaning"),
    element("p", mark ? `${script} · ${mark[1]}` : script, "strokes"),
  );
  node.append(big, info);
  if ([...sound].length === 1) {
    strokes?.(sound).then((found) => {
      if (!found?.paths.length) return;
      big.replaceWith(strokeButton(sound, found));
      info.lastElementChild!.append(` · ${found.paths.length} ${found.paths.length === 1 ? "stroke" : "strokes"}`);
      info.append(writeButton(sound, found, node));
    });
  }
  if (speak && !mark) node.append(listenButton(speak, sound, `Listen to ${sound}`));
  return node;
}

function formsTable(forms: Form[]): HTMLElement {
  const table = element("table", "", "forms");
  const body = element("tbody");
  for (const { label, form } of forms) {
    const row = element("tr");
    const value = element("td", form);
    value.lang = "ja";
    row.append(element("th", label), value);
    body.append(row);
  }
  table.append(body);
  return table;
}

// Clicking a card opens what lies behind its word: the forms of a verb or adjective,
// and each kanji and kana it is written with.
export function expandable(node: HTMLElement, word: Word, engine: Engine, speak?: Speak): HTMLElement {
  const chars = characters(word.surface);
  const forms = word.conjugation ? conjugate(word.base, word.conjugation, word.pos) : undefined;
  if (chars.length === 0 && !forms) return node;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.setAttribute("aria-expanded", "false");
  node.classList.add("opens");
  const toggle = () => {
    const open = node.getAttribute("aria-expanded") !== "true";
    node.setAttribute("aria-expanded", String(open));
    node.querySelector(".more")?.remove();
    if (!open) return;
    const more = element("div", "", "more");
    // て shares its spelling with the って of "you said", and its note tells what it does.
    const meanings = word.detail === "接続助詞" && word.notes?.length ? undefined : moreMeanings(engine.lookup(word), word.base);
    if (meanings) more.append(meanings);
    if (forms) more.append(formsTable(forms));
    const others = moreForms(word, engine.lookup(word));
    if (others) more.append(others);
    if (chars.length > 0) {
      const list = element("ul", "", "parts");
      list.append(
        ...chars.map((c) =>
          scriptOf([...c][0]!) === "kanji"
            ? kanjiPart(c, engine.kanji?.(c), speak, engine.strokes)
            : kanaPart(c, speak, engine.strokes),
        ),
      );
      chars.forEach((char, i) => {
        if (engine.known && scriptOf([...char][0]!) === "kanji") list.children[i]!.append(knownButton(char, engine.known));
      });
      more.append(list);
    }
    const pair = pairOf(word, engine.lookup(word));
    if (pair) more.insertBefore(pairTable(pair), more.querySelector(".parts"));
    node.append(more);
  };
  node.addEventListener("click", toggle);
  node.addEventListener("keydown", (event) => {
    // Keys pressed on a button inside the card belong to that button.
    if (event.target !== node || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    toggle();
  });
  return node;
}
