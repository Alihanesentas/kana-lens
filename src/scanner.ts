import type { Camera, OpenCamera } from "./camera";
import { action, element, svgElement } from "./dom";
import type { Found, ReadPhoto } from "./ocr";
import { cleanOcrText, japaneseOnly } from "./ocr-text";

// Time between two readings, so the phone is not kept busy.
const REST = 300;
const AFTER_FAILURE = 1000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The Japanese of each text found. A block is one sign or paragraph, so its lines are joined.
export function japaneseTexts(found: Found[]): Found[] {
  return found.flatMap(({ text, box }) => {
    const japanese = japaneseOnly(cleanOcrText(text)).replaceAll("\n", "");
    return japanese ? [{ text: japanese, box }] : [];
  });
}

// A live viewfinder: each Japanese text in front of the camera gets a numbered box,
// and the texts go into the text box, one per line, in the same order.
export function scanner(openCamera: OpenCamera, readPhoto: ReadPhoto, fill: (text: string) => void, show: (i: number) => void) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const boxes = svgElement("svg", { class: "boxes", "aria-hidden": "true" });
  const message = element("p", "", "photo-status");
  message.setAttribute("role", "status");
  let camera: Camera | undefined;
  // Raised by every open, pause and close, so a slow camera or an old reading is dropped.
  let session = 0;
  // The texts now on the page, and those of the last reading.
  let shown = "";
  let last = "";

  // Boxes are drawn in the video's own pixels; the SVG is scaled the way the video is.
  function draw(texts: Found[]) {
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
        group.addEventListener("click", () => show(i));
        return [group];
      }),
    );
  }

  async function watch(mine: number) {
    while (mine === session && camera) {
      let rest = REST;
      try {
        const texts = japaneseTexts(await readPhoto(await camera.shoot()));
        if (mine !== session) return;
        draw(texts);
        const found = texts.map((t) => t.text).join("\n");
        message.textContent = found ? "" : "Point the camera at Japanese text.";
        // After the first texts, two readings must agree, so a shaking hand does not swap the cards all the time.
        if (found && found !== shown && (!shown || found === last)) {
          shown = found;
          fill(found);
        }
        last = found;
      } catch (error) {
        console.error(error);
        if (mine !== session) return;
        message.textContent = "Could not read the picture. Trying again…";
        rest = AFTER_FAILURE;
      }
      await wait(rest);
    }
  }

  function close() {
    session++;
    camera?.stop();
    camera = undefined;
    boxes.replaceChildren();
    viewfinder.hidden = true;
    start.hidden = false;
  }

  async function open() {
    const mine = ++session;
    start.hidden = true;
    viewfinder.hidden = false;
    pause.textContent = "Pause";
    pause.disabled = true;
    message.textContent = "";
    shown = last = "";
    try {
      const opened = await openCamera(video);
      if (mine !== session) return opened.stop();
      camera = opened;
      pause.disabled = false;
      void watch(mine);
    } catch (error) {
      console.error(error);
      if (mine !== session) return;
      close();
      message.textContent = "Could not open the camera. Check that this app may use it.";
    }
  }

  // A paused viewfinder keeps its picture and boxes, to look at them in peace.
  function togglePause() {
    if (!camera) return;
    const mine = ++session;
    if (pause.textContent === "Pause") {
      pause.textContent = "Resume";
      video.pause();
    } else {
      pause.textContent = "Pause";
      video.play().catch(console.error);
      void watch(mine);
    }
  }

  const start = action("Scan with camera", () => void open(), "primary");
  start.disabled = true;
  const pause = action("Pause", togglePause, "primary");
  const controls = element("div", "", "controls");
  controls.append(pause, action("Close", close));
  const frame = element("div", "", "frame");
  frame.append(video, boxes);
  const viewfinder = element("div", "", "viewfinder");
  viewfinder.hidden = true;
  viewfinder.append(frame, controls);
  return { nodes: [start, viewfinder, message], enable: () => (start.disabled = false) };
}
