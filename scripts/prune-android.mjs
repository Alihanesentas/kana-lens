// Leaves out of the Android build what only the browser uses: the translation model, the photo reader,
// and the ONNX runtime files of the translation worker. The voice's own ONNX runtime file is kept.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const assets = "dist/assets";
const files = readdirSync(assets);
const voiceRuntime = files.find((f) => /^ort\.bundle\.min-.*\.js$/.test(f));
if (!voiceRuntime) throw new Error("The voice's ONNX runtime was not found in dist/assets");
const kept = new Set(readFileSync(join(assets, voiceRuntime), "utf8").match(/ort-wasm[\w.-]+\.(?:wasm|mjs)/g) ?? []);
if (kept.size === 0) throw new Error(`${voiceRuntime} names no ONNX runtime file`);

for (const file of files) {
  if (file.startsWith("ort-wasm") && !kept.has(file)) rmSync(join(assets, file));
}
rmSync("dist/models", { recursive: true, force: true });
rmSync("dist/ocr", { recursive: true, force: true });
console.log(`Kept ${[...kept].join(", ")} for the voice.`);
