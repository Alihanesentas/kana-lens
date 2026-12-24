// Downloads JMdict and KANJIDIC2, and writes public/dictionary.json with the common words, public/words/ with
// the others that the word splitter knows, and public/kanji.json.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import kuromoji from "kuromoji";
import { compoundFiles } from "../src/compounds.ts";
import { toEntries } from "../src/jmdict.ts";
import { toKanji } from "../src/kanji.ts";
import { intoFiles } from "../src/rest-words.ts";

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
const rankOf = (char) => ranks.get(char);
const entries = toEntries((await download("jmdict-eng-common")).words, rankOf);
writeFileSync("public/dictionary.json", JSON.stringify(entries));
console.log(`${entries.length} entries written to public/dictionary.json`);

// Every word the splitter may find, in its dictionary form. It has no use for names here.
async function splitterWords() {
  const tokenizer = await new Promise((resolve, reject) =>
    kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((error, built) => (error ? reject(error) : resolve(built))),
  );
  const known = tokenizer.token_info_dictionary;
  const words = new Set();
  for (const ids of Object.values(known.target_map)) {
    for (const id of ids) {
      const [, pos, detail, , , , , base] = known.getFeatures(String(id)).split(",");
      if (detail !== "固有名詞" && detail !== "数" && !["助詞", "助動詞", "記号"].includes(pos)) words.add(base);
    }
  }
  return words;
}

const common = new Set(entries.flatMap((entry) => [...entry.kanji, ...entry.kana]));
const known = await splitterWords();
const wanted = (written) => known.has(written) && !common.has(written);
const OLD = ["arch", "obs", "rare"];
const alive = (word) => !word.sense.every((sense) => sense.misc?.some((tag) => OLD.includes(tag)));
const living = (await download("jmdict-eng")).words.filter(alive);
const others = living.filter((word) => [...word.kanji, ...word.kana].some(({ text }) => wanted(text)));
const files = intoFiles(toEntries(others, rankOf), wanted);
rmSync("public/words", { recursive: true, force: true });
mkdirSync("public/words");
files.forEach((list, i) => writeFileSync(`public/words/${i}.json`, JSON.stringify(list)));
console.log(`${others.length} more entries written to public/words`);

// Those the splitter cuts in two or more, as long as their kanji are ones to be met.
const met = (word) => [...word.kanji[0].text].every((char) => !/\p{Script=Han}/u.test(char) || (rankOf(char) ?? Infinity) <= 2500);
// What a sign says comes before what it is said for: お持ち帰り is takeaway, though slang comes first.
const plain = (sense) => !sense.misc?.some((tag) => ["sl", "vulg", "joc", "derog", "net-sl", ...OLD].includes(tag));
const joined = living
  .filter((word) => word.kanji.length > 0 && met(word))
  .map((word) => ({ ...word, sense: word.sense.some(plain) ? word.sense.filter(plain) : word.sense }));
const compounds = compoundFiles(toEntries(joined, rankOf), (written) => known.has(written) || common.has(written));
rmSync("public/compounds", { recursive: true, force: true });
mkdirSync("public/compounds");
compounds.forEach((file, i) => writeFileSync(`public/compounds/${i}.json`, JSON.stringify(file)));
console.log(`${compounds.reduce((sum, file) => sum + Object.keys(file).length, 0)} compounds written to public/compounds`);

// The word splitter loads its own data files over HTTP.
cpSync("node_modules/kuromoji/dict", "public/dict", { recursive: true });
