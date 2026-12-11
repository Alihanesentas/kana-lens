// Records the dictionary's common words with the app's voice into public/voice/words, so the app
// plays them at once instead of running the model, which takes seconds on a slow phone.
// Needs ffmpeg with libopus. Run by `npm run voice`; words already recorded are kept.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as ort from "onnxruntime-node";
import type { Entry } from "../src/dictionary";
import { dictionaryFiles } from "../src/dictionary-file";
import { wordsToRecord } from "../src/recordings";
import { parts, soundIds } from "../src/voice";
import { loadWordSplitter } from "../src/words";

const FOLDER = "public/voice/words";
const STYLE = 256;
const RATE = 24000;
// Words made at once; the runtime also splits each over several cores.
const AT_ONCE = 3;

const read = (url: string) => readFile(join("public", url)).then((data) => new Response(data), () => new Response(null, { status: 404 }));
const split = await loadWordSplitter("/dict", dictionaryFiles(read));
const entries: Entry[] = JSON.parse(await readFile("public/dictionary.json", "utf8"));
const words = wordsToRecord(entries, split);

const session = await ort.InferenceSession.create("public/voice/kokoro-uint8.onnx");
const styles = new Float32Array((await readFile("public/voice/jf_gongitsune.bin")).buffer.slice(0));

async function say(sounds: string): Promise<Float32Array> {
  const said: Float32Array[] = [];
  for (const ids of parts(sounds).map(soundIds)) {
    // The voice has a style for each length of text.
    const at = Math.min(ids.length - 2, styles.length / STYLE - 1) * STYLE;
    const { waveform } = await session.run({
      input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
      style: new ort.Tensor("float32", styles.slice(at, at + STYLE), [1, STYLE]),
      speed: new ort.Tensor("float32", new Float32Array([1]), [1]),
    });
    said.push(waveform!.data as Float32Array);
  }
  const all = new Float32Array(said.reduce((n, s) => n + s.length, 0));
  said.reduce((at, s) => (all.set(s, at), at + s.length), 0);
  return all;
}

// Opus at 16 kbit/s, tuned for speech, with the silence before and after the word cut off.
function encode(samples: Float32Array, file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpeg = execFile(
      "ffmpeg",
      ["-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0",
        "-af", "silenceremove=start_periods=1:start_threshold=-50dB:stop_periods=-1:stop_threshold=-50dB:stop_duration=0.1",
        "-c:a", "libopus", "-b:a", "16k", "-application", "voip", file],
      (error) => (error ? reject(error) : resolve()),
    );
    ffmpeg.stdin!.end(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  });
}

// A file is named by how its word is said, so it stays the same when the dictionary changes.
const name = (sounds: string) => createHash("sha1").update(sounds).digest("hex").slice(0, 12);

await mkdir(FOLDER, { recursive: true });
const index: Record<string, string> = {};
let done = 0;
let next = 0;
const started = Date.now();
async function work() {
  while (next < words.length) {
    const { sounds } = words[next++]!;
    const file = name(sounds);
    const path = join(FOLDER, `${file}.ogg`);
    if (!existsSync(path)) await encode(await say(sounds), path);
    index[sounds] = file;
    if (++done % 500 === 0) console.log(`${done} of ${words.length} words, ${Math.round((Date.now() - started) / 1000)} s`);
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, work));
await writeFile(join(FOLDER, "index.json"), JSON.stringify(index));
console.log(`${words.length} words recorded in ${FOLDER}.`);
