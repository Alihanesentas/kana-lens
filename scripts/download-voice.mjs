// Downloads the Japanese voice into public/voice, so the app speaks without a network or the phone's own voices.
// Kokoro 82M (Apache-2.0), its 8-bit model, with the jf_gongitsune voice.
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const REPO = "onnx-community/Kokoro-82M-v1.0-ONNX";
const FILES = { "onnx/model_quantized.onnx": "kokoro.onnx", "voices/jf_gongitsune.bin": "jf_gongitsune.bin" };

mkdirSync("public/voice", { recursive: true });
// The voice the app had before.
for (const old of ["css10-ja.onnx", "css10-ja.onnx.json"]) rmSync(join("public/voice", old), { force: true });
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
