// Downloads the Japanese voice into public/voice, so the app speaks without a network or the phone's own voices.
// Kokoro 82M (Apache-2.0), its uint8 model, with the jf_gongitsune voice. Of the models offered, the
// uint8 one is the fastest on a phone: about 3 s a word on a Helio G85, where the 8-bit one took 5.5 s.
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const REPO = "onnx-community/Kokoro-82M-v1.0-ONNX";
const REVISION = "1939ad2a8e416c0acfeecc08a694d14ef25f2231";
const FILES = { "onnx/model_uint8.onnx": "kokoro-uint8.onnx", "voices/jf_gongitsune.bin": "jf_gongitsune.bin" };

mkdirSync("public/voice", { recursive: true });
// The voices the app had before.
for (const old of ["css10-ja.onnx", "css10-ja.onnx.json", "kokoro.onnx"]) rmSync(join("public/voice", old), { force: true });
for (const [file, name] of Object.entries(FILES)) {
  const target = join("public/voice", name);
  if (existsSync(target)) continue;
  console.log(`Downloading ${file}…`);
  const response = await fetch(`https://huggingface.co/${REPO}/resolve/${REVISION}/${file}`);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${file}`);
  // A broken download must not be mistaken for a finished file.
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${target}.part`));
  renameSync(`${target}.part`, target);
}
console.log("The voice is ready.");
