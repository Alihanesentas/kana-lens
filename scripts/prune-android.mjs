// Leaves out of the Android build what only the browser uses: the translation model, the photo reader,
// and the ONNX runtime files of the page. On Android, ML Kit translates and the phone's own ONNX
// runtime runs the voice (VoicePlugin.java); the voice's model and style stay, as it reads them.
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const assets = "dist/assets";
for (const file of readdirSync(assets)) {
  if (file.startsWith("ort-wasm")) rmSync(join(assets, file));
}
rmSync("dist/models", { recursive: true, force: true });
rmSync("dist/ocr", { recursive: true, force: true });
console.log("Left out the browser's models and ONNX runtime files.");
