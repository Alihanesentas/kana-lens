// Downloads the Japanese voice into public/voice, so the app speaks without a network or the phone's own voices.
// Piper Plus CSS10 Japanese model: trained on the CSS10 Japanese recordings, which are in the public domain.
import { createWriteStream, existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const REPO = "ayousanz/piper-plus-css10-ja-6lang";
const FILES = { "css10-ja-6lang-fp16.onnx": "css10-ja.onnx", "config.json": "css10-ja.onnx.json" };

mkdirSync("public/voice", { recursive: true });
for (const [file, name] of Object.entries(FILES)) {
  const target = join("public/voice", name);
  if (existsSync(target)) continue;
  console.log(`Downloading ${file}…`);
  const response = await fetch(`https://huggingface.co/${REPO}/resolve/main/${file}`);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${file}`);
  // A broken download must not be mistaken for a finished file.
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${target}.part`));
  renameSync(`${target}.part`, target);
}
console.log("The voice is ready.");
