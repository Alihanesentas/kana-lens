// Downloads KanjiVG and writes the stroke order of each kanji to public/strokes/<code>.json, and the
// shapes of all of them to public/strokes/index.json, to find a kanji by drawing it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shapeOf } from "../src/kanji-shapes.ts";
import { strokesFromKanjiVg } from "../src/strokes.ts";

const RELEASE = "r20260714";
const url = `https://github.com/KanjiVG/kanjivg/releases/download/${RELEASE}/kanjivg-${RELEASE.slice(1)}-main.zip`;

const response = await fetch(url);
if (!response.ok) throw new Error(`KanjiVG download failed: ${response.status}`);
const folder = mkdtempSync(join(tmpdir(), "kanjivg-"));
const archive = join(folder, "kanjivg.zip");
writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
execFileSync("unzip", ["-q", archive, "-d", folder]);

const out = "public/strokes";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let count = 0;
const shapes = {};
for (const name of readdirSync(join(folder, "kanji"))) {
  // Files such as 06771-Kaisho.svg are other handwriting styles of the same kanji.
  const code = /^([0-9a-f]{5})\.svg$/.exec(name)?.[1];
  if (!code) continue;
  const strokes = strokesFromKanjiVg(readFileSync(join(folder, "kanji", name), "utf8"));
  if (strokes.paths.length === 0) continue;
  writeFileSync(join(out, `${code}.json`), JSON.stringify(strokes));
  count++;
  const char = String.fromCodePoint(parseInt(code, 16));
  if (/\p{Script=Han}/u.test(char)) shapes[char] = shapeOf(strokes.paths);
}
writeFileSync(join(out, "index.json"), JSON.stringify(shapes));
rmSync(folder, { recursive: true });
console.log(`${count} kanji written to ${out}`);
