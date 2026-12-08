// Downloads the common-words JMdict release and writes public/dictionary.json.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toEntries } from "../src/jmdict.ts";

const VERSION = "3.6.2+20261201004531";
const url =
  "https://github.com/scriptin/jmdict-simplified/releases/download/" +
  `${encodeURIComponent(VERSION)}/jmdict-eng-common-${encodeURIComponent(VERSION)}.json.tgz`;

const response = await fetch(url);
if (!response.ok) throw new Error(`Download failed: $git{response.status}`);

const folder = mkdtempSync(join(tmpdir(), "jmdict-"));
const archive = join(folder, "jmdict.tgz");
writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
const json = execFileSync("tar", ["-xzOf", archive], { maxBuffer: 512 * 1024 * 1024 });
rmSync(folder, { recursive: true });

const entries = toEntries(JSON.parse(json.toString("utf8")).words);
mkdirSync("public", { recursive: true });
writeFileSync("public/dictionary.json", JSON.stringify(entries));
// The word splitter loads its own data files over HTTP.
cpSync("node_modules/kuromoji/dict", "public/dict", { recursive: true });
console.log(`${entries.length} entries written to public/dictionary.json`);
