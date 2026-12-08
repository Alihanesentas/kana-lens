import type { Camera, OpenCamera } from "./camera";
import { action, element } from "./dom";
import type { ReadPhoto } from "./ocr";
import { cleanOcrText } from "./ocr-text";

// A viewfinder that fills the text box with what is written in front of the camera.
export function scanner(openCamera: OpenCamera, readPhoto: ReadPhoto, fill: (text: string) => void) {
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

import { savedWords, type SavedWord, type SavedWords, type Store } from "./saved";
