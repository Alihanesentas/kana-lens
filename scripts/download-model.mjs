// Downloads the translation models into public/models, so the app serves them itself.
import { copyFileSync, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { gunzipSync } from "node:zlib";

// FuguMT by staka, made ready for Transformers.js by Kadonox (CC BY-SA 4.0), for Japanese and English,
// and opus-mt by Helsinki-NLP (Apache-2.0), as ONNX by Xenova, for Turkish into English. The Android app
// downloads the last two itself the first time (see translate-worker.ts).
const MODELS = ["Kadonox/fugumt-ja-en-onnx", "Kadonox/fugumt-en-ja-onnx", "Xenova/opus-mt-tr-en"];
const FILES = [
  "config.json",
  "generation_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];

for (const model of MODELS) {
  for (const file of FILES) {
    const target = join("public/models", model, file);
    if (existsSync(target)) continue;
    console.log(`Downloading ${model}/${file}…`);
    const response = await fetch(`https://huggingface.co/${model}/resolve/main/${file}`);
    if (!response.ok) throw new Error(`Download failed: ${response.status} ${model}/${file}`);
    mkdirSync(dirname(target), { recursive: true });
    // A broken download must not be mistaken for a finished file.
    await pipeline(Readable.fromWeb(response.body), createWriteStream(`${target}.part`));
    renameSync(`${target}.part`, target);
  }
}
// The model used before, opus-mt for Japanese, translated less well and is no longer read.
rmSync("public/models/Xenova/opus-mt-ja-en", { recursive: true, force: true });
console.log("The translation models are ready.");

// The photo reader's files, also served by the app: its own server is far faster than a CDN.
mkdirSync("public/ocr", { recursive: true });
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", "public/ocr/worker.min.js");
for (const variant of ["", "-simd", "-relaxedsimd"]) {
  const core = `tesseract-core${variant}-lstm.wasm.js`;
  copyFileSync(`node_modules/tesseract.js-core/${core}`, `public/ocr/${core}`);
}
if (!existsSync("public/ocr/jpn.traineddata")) {
  console.log("Downloading the Japanese reading data…");
  const response = await fetch("https://cdn.jsdelivr.net/npm/@tesseract.js-data/jpn/4.0.0_best_int/jpn.traineddata.gz");
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  writeFileSync("public/ocr/jpn.traineddata", gunzipSync(await response.arrayBuffer()));
}
console.log("The photo reader is ready.");
