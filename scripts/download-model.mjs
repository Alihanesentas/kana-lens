// Downloads the translation model into public/models, so the app serves it itself.
import { createWriteStream, existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL = "Xenova/opus-mt-ja-en";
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
console.log("The translation model is ready.");
