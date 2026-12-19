import type { Camera, OpenCamera } from "./camera";
import { action, element, svgElement } from "./dom";
import type { Box, Found, ReadPhoto } from "./ocr";
import { cleanOcrText, japaneseOnly } from "./ocr-text";
import { around, joinBrokenLines, type Line, type Piece } from "./paragraph";
import { hasJapanese } from "./script";
import { steadier } from "./steady";

// Time between two readings in the browser, so the computer is not kept busy.
const REST = 300;
const AFTER_FAILURE = 1000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const count = (text: string, letters: RegExp) => text.match(letters)?.length ?? 0;
const KANA_AND_KANJI = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu;
const LATIN = /\p{Script=Latin}/gu;

// A word of a sign belongs to its Japanese when it has more kana and kanji than Latin letters,
// or no letters at all, as a time or a price. "Tokyoの" is English with a stray kana read in.
const partOfJapanese = (word: string) => count(word, KANA_AND_KANJI) >= count(word, LATIN);

const height = (b: Box) => b.bottom - b.top;

// The lines a block's words stand on, top to bottom, leaving out those with no Japanese.
// A line keeps its English here, as it counts for how far the line reaches.
function japaneseLines(words: Found[]): Line[] {
  const lines: { text: string; box: Box }[][] = [];
  for (const { text, box } of words) {
    if (!box) continue;
    const before = lines.at(-1)?.at(-1)?.box;
    const same = before && (box.top + box.bottom) / 2 < before.bottom && box.left >= before.left;
    if (same) lines.at(-1)!.push({ text, box });
    else lines.push([{ text, box }]);
  }
  return lines
    .filter((line) => line.some((w) => partOfJapanese(w.text) && hasJapanese(w.text)))
    .map((line) => ({ box: around(line.map((w) => w.box)), height: Math.max(...line.map((w) => height(w.box))) }));
}

// The Japanese of each text found. A block is one sign or paragraph, so its lines are joined,
// and so are blocks that are the lines of one sentence.
// When the words of a block are known, the box is drawn around its Japanese words only,
// not around the English written next to them.
export function japaneseTexts(found: Found[]): Found[] {
  const pieces = found.flatMap(({ text, box, words }): Piece[] => {
    const kept = words?.filter((w) => partOfJapanese(w.text));
    const source = kept ? kept.map((w) => w.text).join(" ") : text;
    const japanese = japaneseOnly(cleanOcrText(source)).replaceAll("\n", "");
    if (!hasJapanese(japanese)) return [];
    const boxes = kept?.flatMap((w) => (w.box ? [w.box] : []));
    const raw = source.trim();
    // Without the words only a text of a single line tells where its line is.
    const lines = words?.length ? japaneseLines(words) : box && !raw.includes("\n") ? [{ box, height: height(box) }] : [];
    return [{ found: { text: japanese, box: boxes?.length ? around(boxes) : box }, raw, first: lines[0], last: lines.at(-1) }];
  });
  return joinBrokenLines(pieces);
}

type Heard = {
  read: (found: Found[]) => void;
  failed: (error: unknown) => void;
  tapped: (i: number) => void;
};

// Where the pictures come from and where their boxes are drawn.
export type Source = {
  // Fills `screen` with the camera picture and hands over each reading until closed or paused.
  open: (screen: HTMLElement, heard: Heard) => Promise<void>;
  // Draws a numbered box around each of these texts.
  mark: (texts: Found[]) => void;
  pause: () => void;
  resume: () => void;
  close: () => void;
  // The picture stays at the top of the screen while the page scrolls below it.
  fixed?: boolean;
};

// The browser's camera in a video, read by `readPhoto` one picture at a time; the boxes are an SVG over it.
export function webSource(openCamera: OpenCamera, readPhoto: ReadPhoto): Source {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const boxes = svgElement("svg", { class: "boxes", "aria-hidden": "true" });
  const frame = element("div", "", "frame");
  frame.append(video, boxes);
  let camera: Camera | undefined;
  let heard: Heard | undefined;
  // Raised by every open, pause and close, so a slow camera or an old reading is dropped.
  let session = 0;

  async function watch(mine: number) {
    while (mine === session && camera && heard) {
      let rest = REST;
      try {
        const found = await readPhoto(await camera.shoot());
        if (mine !== session) return;
        heard.read(found);
      } catch (error) {
        if (mine !== session) return;
        heard.failed(error);
        rest = AFTER_FAILURE;
      }
      await wait(rest);
    }
  }

  return {
    async open(screen, listener) {
      const mine = ++session;
      heard = listener;
      if (frame.parentElement !== screen) screen.append(frame);
      const opened = await openCamera(video);
      if (mine !== session) return opened.stop();
      camera = opened;
      void watch(mine);
    },
    // Boxes are drawn in the video's own pixels; the SVG is scaled the way the video is.
    mark(texts) {
      const width = video.videoWidth || 1;
      const height = video.videoHeight || 1;
      boxes.setAttribute("viewBox", `0 0 ${width} ${height}`);
      const size = Math.max(width, height) * 0.035;
      boxes.replaceChildren(
        ...texts.flatMap(({ box }, i) => {
          if (!box) return [];
          const group = svgElement("g", { class: "box" });
          const at = (n: number) => String(Math.round(n));
          // The number sits on the box's top edge, or just inside it at the top of the picture.
          const tag = box.top >= size ? box.top - size : box.top;
          group.append(
            svgElement("rect", { x: at(box.left), y: at(box.top), width: at(box.right - box.left), height: at(box.bottom - box.top) }),
            svgElement("rect", { class: "tag", x: at(box.left), y: at(tag), width: at(size), height: at(size) }),
          );
          const number = svgElement("text", { x: at(box.left + size / 2), y: at(tag + size * 0.72), "font-size": at(size * 0.7) });
          number.textContent = String(i + 1);
          group.append(number);
          group.addEventListener("click", () => heard?.tapped(i));
          return [group];
        }),
      );
    },
    pause() {
      session++;
      video.pause();
    },
    resume() {
      const mine = ++session;
      video.play().catch(console.error);
      void watch(mine);
    },
    close() {
      session++;
      camera?.stop();
      camera = undefined;
      boxes.replaceChildren();
    },
  };
}

type Listener = { remove: () => Promise<void> };
type Place = { left: number; top: number; width: number; height: number; viewport: number };
type Block = { text: string; left: number; top: number; right: number; bottom: number; words?: Block[] };

// LiveTextPlugin.java: the phone's own camera, read by ML Kit as it runs.
export type LiveText = {
  start: (place: Place) => Promise<void>;
  place: (place: Place) => Promise<void>;
  mark: (options: { boxes: Box[] }) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  addListener(event: "texts", listener: (reading: { blocks: Block[] }) => void): Promise<Listener>;
  addListener(event: "tap", listener: (tap: { index: number }) => void): Promise<Listener>;
};

const found = ({ text, words, left, top, right, bottom }: Block): Found => ({
  text,
  box: { left, top, right, bottom },
  ...(words ? { words: words.map(found) } : {}),
});

// The phone shows the camera itself, over the place the page keeps for it.
export function nativeSource(live: LiveText): Source {
  let listeners: Promise<Listener>[] = [];
  let screen: HTMLElement | undefined;
  const where = (): Place => {
    const { left, top, width, height } = screen!.getBoundingClientRect();
    return { left, top, width, height, viewport: window.innerWidth };
  };
  const replace = () => void live.place(where()).catch(console.error);
  const unlisten = () => {
    listeners.forEach((listener) => void listener.then((l) => l.remove()));
    listeners = [];
    window.removeEventListener("resize", replace);
  };

  return {
    fixed: true,
    async open(place, heard) {
      screen = place;
      unlisten();
      listeners = [
        live.addListener("texts", ({ blocks }) => heard.read(blocks.map(found))),
        live.addListener("tap", ({ index }) => heard.tapped(index)),
      ];
      window.addEventListener("resize", replace);
      try {
        await live.start(where());
      } catch (error) {
        unlisten();
        throw error;
      }
    },
    mark: (texts) => void live.mark({ boxes: texts.flatMap((t) => (t.box ? [t.box] : [])) }).catch(console.error),
    pause: () => void live.pause().catch(console.error),
    resume: () => void live.resume().catch(console.error),
    close() {
      unlisten();
      void live.stop().catch(console.error);
    },
  };
}

// A live viewfinder: each Japanese text in front of the camera gets a numbered box,
// and the texts go into the text box, one per line, in the same order.
export function scanner(source: Source, fill: (text: string) => void, show: (i: number) => void) {
  const screen = element("div", "", "screen");
  const message = element("p", "", "photo-status");
  message.setAttribute("role", "status");
  // Raised by every open and close, so a camera that starts late is let go.
  let session = 0;
  let open = false;
  let paused = false;
  // The texts now on the page.
  let shown = "";
  // What most of the last readings agree on, so a shaking hand or a misread letter
  // neither moves the boxes nor swaps the cards all the time.
  const steady = steadier();

  function read(found: Found[]) {
    if (!open) return;
    const texts = steady(japaneseTexts(found));
    source.mark(texts);
    const joined = texts.map((t) => t.text).join("\n");
    message.textContent = joined ? "" : "Point the camera at Japanese text.";
    if (joined && joined !== shown) {
      shown = joined;
      fill(joined);
    }
  }

  function failed(error: unknown) {
    console.error(error);
    if (open) message.textContent = "Could not read the picture. Trying again…";
  }

  // A fixed viewfinder covers the top of the page, so the page starts below it.
  function makeRoom(on: boolean) {
    viewfinder.classList.toggle("fixed", on);
    document.body.style.paddingTop = on ? `${viewfinder.offsetHeight}px` : "";
  }

  function close() {
    session++;
    open = false;
    source.close();
    if (source.fixed) makeRoom(false);
    viewfinder.hidden = true;
    start.hidden = false;
  }

  async function begin() {
    const mine = ++session;
    open = true;
    start.hidden = true;
    viewfinder.hidden = false;
    if (source.fixed) makeRoom(true);
    paused = false;
    pause.textContent = "Pause";
    pause.disabled = true;
    message.textContent = "";
    shown = "";
    steady.clear();
    try {
      await source.open(screen, { read, failed, tapped: show });
      if (mine !== session) return;
      pause.disabled = false;
    } catch (error) {
      console.error(error);
      if (mine !== session) return;
      close();
      message.textContent = "Could not open the camera. Check that this app may use it.";
    }
  }

  // A paused viewfinder keeps its picture and boxes, to look at them in peace.
  function togglePause() {
    paused = !paused;
    pause.textContent = paused ? "Resume" : "Pause";
    if (paused) source.pause();
    else source.resume();
  }

  const start = action("Scan with camera", () => void begin(), "primary");
  start.disabled = true;
  const pause = action("Pause", togglePause, "primary");
  const controls = element("div", "", "controls");
  controls.append(pause, action("Close", close));
  const viewfinder = element("div", "", "viewfinder");
  viewfinder.hidden = true;
  viewfinder.append(screen, controls);
  return { nodes: [start, viewfinder, message], enable: () => (start.disabled = false) };
}
