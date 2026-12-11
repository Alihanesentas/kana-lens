// Leaves out of the Android build what only the browser uses: the translation models, the photo reader,
// and the voice's ONNX runtime files. On Android, the phone's own ONNX runtime runs the voice
// (VoicePlugin.java); the voice's model and style stay, as it reads them. The translation worker
// still runs in the page and keeps its runtime, but downloads its models the first time.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const assets = "dist/assets";
const files = readdirSync(assets);
const translation = files
  .filter((file) => file.startsWith("translate-worker"))
  .map((file) => readFileSync(join(assets, file), "utf8"))
  .join("");
for (const file of files) {
  if (file.startsWith("ort-wasm") && !translation.includes(file)) rmSync(join(assets, file));
}
rmSync("dist/models", { recursive: true, force: true });
rmSync("dist/ocr", { recursive: true, force: true });
console.log("Left out the browser's models, the photo reader and the voice's ONNX runtime files.");
