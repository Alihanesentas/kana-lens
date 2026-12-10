// Downloads the translation model into public/models, so the app serves it itself.
import { copyFileSync, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { gunzipSync } from "node:zlib";

// FuguMT by staka, made ready for Transformers.js by Kadonox. CC BY-SA 4.0.
const MODEL = "Kadonox/fugumt-ja-en-onnx";
const FILES = [
  "config.json",
  "generation_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];

for (const file of FILES) {
  const target = join("public/models", MODEL, file);
  if (existsSync(target)) continue;
  console.log(`Downloading ${file}…`);
  const response = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${file}`);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${file}`);
  mkdirSync(dirname(target), { recursive: true });
  // A broken download must not be mistaken for a finished file.
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${target}.part`));
  renameSync(`${target}.part`, target);
}
// The model used before, opus-mt, translated less well and is no longer read.
rmSync("public/models/Xenova", { recursive: true, force: true });
console.log("The translation model is ready.");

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
