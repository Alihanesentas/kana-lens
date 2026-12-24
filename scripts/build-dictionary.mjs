// Downloads the JMdict common words and KANJIDIC2, and writes public/dictionary.json and public/kanji.json.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toEntries } from "../src/jmdict.ts";
import { toKanji } from "../src/kanji.ts";

const VERSION = "3.6.2+20261201004531";

async function download(name) {
  const version = encodeURIComponent(VERSION);
  const url = `https://github.com/scriptin/jmdict-simplified/releases/download/${version}/${name}-${version}.json.tgz`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download of ${name} failed: ${response.status}`);
  const folder = mkdtempSync(join(tmpdir(), "jmdict-"));
  const archive = join(folder, "data.tgz");
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  const json = execFileSync("tar", ["-xzOf", archive], { maxBuffer: 512 * 1024 * 1024 });
  rmSync(folder, { recursive: true });
  return JSON.parse(json.toString("utf8"));
}

mkdirSync("public", { recursive: true });

const kanji = toKanji((await download("kanjidic2-en")).characters);
writeFileSync("public/kanji.json", JSON.stringify(kanji));
console.log(`${kanji.length} kanji written to public/kanji.json`);

const ranks = new Map(kanji.map(({ char, frequency }) => [char, frequency]));
const entries = toEntries((await download("jmdict-eng-common")).words, (char) => ranks.get(char));
writeFileSync("public/dictionary.json", JSON.stringify(entries));
console.log(`${entries.length} entries written to public/dictionary.json`);

// The word splitter loads its own data files over HTTP.
cpSync("node_modules/kuromoji/dict", "public/dict", { recursive: true });
