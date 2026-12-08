import { deviceCamera, type Camera, type OpenCamera } from "./camera";
import type { Entry } from "./dictionary";
import type { Kanji } from "./kanji";
import { groupByScript } from "./group";
import { scriptOf } from "./script";
import type { Speak } from "./speech";
import type { ReadPhoto } from "./ocr";
import { cleanOcrText } from "./ocr-text";
import type { Translate } from "./translator";
import { wordClasses } from "./word-class";
import type { Word } from "./words";

export type Engine = {
  split: (text: string) => Word[];
  lookup: (word: Word) => Entry[];
  kanji?: (char: string) => Kanji | undefined;
};

function element(tag: string, text = "", className = ""): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Word and reading on top; meanings, grammar and scripts below the line.
const SPEAKER =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

function listenButton(speak: Speak, text: string, label: string): HTMLButtonElement {
  const button = action("", (event) => {
    event.stopPropagation();
    speak(text);
  }, "listen");
  button.innerHTML = SPEAKER;
  button.setAttribute("aria-label", label);
  button.title = label;
  return button;
}

function card(word: Word, entries: Entry[], kind: string, speak?: Speak): HTMLElement {
  const node = element("article");
  const segments = groupByScript(word.surface);
  const title = element("h2");
  title.lang = "ja";
  title.append(...segments.map((s) => element("span", s.text, s.script)));
  const line = element("div", "", "word");
  line.append(title);
  if (speak) line.append(listenButton(speak, word.spoken ?? word.surface, `Listen to ${word.surface}`));
  const head = element("div", "", "head");
  head.append(line, element("p", word.romaji, "romaji"), element("p", kind, "class"));
  const body = element("div", "", "body");
  node.append(head, body);
  const scripts = element("p", [...new Set(segments.map((s) => s.script))].join(" + "), "script");

  const notes = word.notes ?? [];
  if (notes.length > 0) body.append(element("p", notes.join(" · "), "grammar"));
  // An explained ending needs no dictionary lines.
  if (word.pos === "助動詞" && notes.length > 0) {
    body.append(scripts);
    return node;
  }

  const meanings = entries.flatMap((e) => e.meanings).slice(0, 3);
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

function kanjiPart(char: string, kanji?: Kanji, speak?: Speak): HTMLElement {
  const node = element("li");
  const big = element("span", char, "char");
  big.lang = "ja";
  const info = element("div");
  if (!kanji) {
    info.append(element("p", "No details for this character", "empty"));
  } else {
    const readings = element("p", "", "readings");
    readings.lang = "ja";
    readings.textContent = [...kanji.on, ...kanji.kun].join("、");
    info.append(element("p", kanji.meanings.join(", "), "meaning"), readings, element("p", `${kanji.strokes} strokes`, "strokes"));
  }
  node.append(big, info);
  // Dots and dashes in KANJIDIC readings mark where the kana ending starts.
  const sounds = kanji ? [...kanji.on, ...kanji.kun].map((r) => r.replace(/[.\-]/g, "")) : [];
  if (speak && sounds.length > 0) node.append(listenButton(speak, sounds.join("、"), `Listen to the readings of ${char}`));
  return node;
}

// Clicking a word with kanji opens the characters it is written with.
function withKanji(node: HTMLElement, surface: string, kanji: NonNullable<Engine["kanji"]>, speak?: Speak): HTMLElement {
  const chars = [...surface].filter((c) => scriptOf(c) === "kanji");
  if (chars.length === 0) return node;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.setAttribute("aria-expanded", "false");
  node.classList.add("opens");
  const toggle = () => {
    const open = node.getAttribute("aria-expanded") !== "true";
    node.setAttribute("aria-expanded", String(open));
    node.querySelector(".parts")?.remove();
    if (open) {
      const list = element("ul", "", "parts");
      list.append(...chars.map((c) => kanjiPart(c, kanji(c), speak)));
      node.append(list);
    }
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

function sentence(text: string, words: Word[], translation?: HTMLElement, speak?: Speak): HTMLElement {
  const node = element("div", "", "sentence");
  const original = element("p", text.trim(), "original");
  original.lang = "ja";
  const romaji = words.map((w) => w.romaji).join(" ");
  const line = element("div", "", "line");
  line.append(original);
  if (speak) line.append(listenButton(speak, text.trim(), "Listen to the sentence"));
  node.append(line, element("p", romaji, "romaji"));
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
    const target = (node = element("p", "Translating… (the first one takes longer)", "translation"));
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

function action(label: string, run: (event: MouseEvent) => void, className = ""): HTMLButtonElement {
  const button = element("button", label, className) as HTMLButtonElement;
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

// A viewfinder that fills the text box with what is written in front of the camera.
function scanner(openCamera: OpenCamera, readPhoto: ReadPhoto, fill: (text: string) => void) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const message = element("p", "", "photo-status");
  message.setAttribute("role", "status");
  let camera: Camera | undefined;
  // Raised by every open and close, so a slow camera or an old reading is dropped.
  let session = 0;
  let latest = 0;

  function close() {
    session++;
    camera?.stop();
    camera = undefined;
    viewfinder.hidden = true;
    start.hidden = false;
  }

  async function open() {
    const mine = ++session;
    start.hidden = true;
    viewfinder.hidden = false;
    capture.disabled = true;
    message.textContent = "";
    try {
      const opened = await openCamera(video);
      if (mine !== session) return opened.stop();
      camera = opened;
      capture.disabled = false;
    } catch (error) {
      console.error(error);
      if (mine !== session) return;
      close();
      message.textContent = "Could not open the camera. Check that this app may use it.";
    }
  }

  async function read() {
    const current = camera;
    if (!current) return;
    capture.disabled = true;
    const request = ++latest;
    try {
      const photo = await current.shoot();
      close();
      message.textContent = "Reading the picture…";
      const text = cleanOcrText(await readPhoto(photo));
      if (request !== latest) return;
      message.textContent = text ? "" : "No text found in the picture.";
      if (text) fill(text);
    } catch (error) {
      console.error(error);
      close();
      if (request === latest) message.textContent = "Could not read the picture. Try again.";
    }
  }

  const start = action("Scan with camera", () => void open(), "primary");
  start.disabled = true;
  const capture = action("Capture", () => void read(), "primary");
  const controls = element("div", "", "controls");
  controls.append(capture, action("Close", close));
  const viewfinder = element("div", "", "viewfinder");
  viewfinder.hidden = true;
  viewfinder.append(video, controls);
  return { nodes: [start, viewfinder, message], enable: () => (start.disabled = false) };
}

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  translate?: Translate,
  readPhoto?: ReadPhoto,
  openCamera: OpenCamera = deviceCamera,
  speak?: Speak,
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = "日本語を入力 / Type Japanese text";
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const whole = element("div");
  const results = element("section");
  const scan =
    readPhoto &&
    scanner(openCamera, readPhoto, (text) => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
    });
  root.replaceChildren(...(scan ? scan.nodes : []), input, status, whole, results);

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
  scan?.enable();
  const translation = translate && translator(translate);
  input.addEventListener("input", () => {
    const words = engine.split(input.value).filter((w) => w.pos !== "記号");
    const translated = translation?.(words.length > 0 ? input.value.trim() : "");
    whole.replaceChildren(...(words.length > 0 ? [sentence(input.value, words, translated, speak)] : []));
    const kinds = wordClasses(words);
    results.replaceChildren(
      ...words.map((w, i) => {
        const node = card(w, engine.lookup(w), kinds[i]!, speak);
        return engine.kanji ? withKanji(node, w.surface, engine.kanji, speak) : node;
      }),
    );
  });
}
