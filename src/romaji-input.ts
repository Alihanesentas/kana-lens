// Romaji typed by someone without a Japanese keyboard, turned into kana and looked up.
import type { Entry } from "./dictionary";
import { toKatakana } from "./script";

const SOUNDS = new Map<string, string>();
function add(consonant: string, kana: string, vowels = "aiueo") {
  const sounds = kana.split(" ");
  [...vowels].forEach((vowel, i) => SOUNDS.set(consonant + vowel, sounds[i]!));
}
add("", "あ い う え お");
add("k", "か き く け こ");
add("g", "が ぎ ぐ げ ご");
add("s", "さ し す せ そ");
add("z", "ざ じ ず ぜ ぞ");
add("t", "た ち つ て と");
add("d", "だ ぢ づ で ど");
add("n", "な に ぬ ね の");
add("h", "は ひ ふ へ ほ");
add("b", "ば び ぶ べ ぼ");
add("p", "ぱ ぴ ぷ ぺ ぽ");
add("m", "ま み む め も");
add("y", "や ゆ よ", "auo");
add("r", "ら り る れ ろ");
add("w", "わ うぃ うぇ を", "aieo");
add("f", "ふぁ ふぃ ふ ふぇ ふぉ");
add("v", "ゔぁ ゔぃ ゔ ゔぇ ゔぉ");
add("sh", "しゃ し しゅ しぇ しょ");
add("ch", "ちゃ ち ちゅ ちぇ ちょ");
add("ts", "つ", "u");
add("j", "じゃ じ じゅ じぇ じょ");
for (const [consonant, kana] of Object.entries({ k: "き", g: "ぎ", s: "し", z: "じ", j: "じ", t: "ち", c: "ち", d: "ぢ", n: "に", h: "ひ", b: "び", p: "ぴ", m: "み", r: "り" })) {
  add(`${consonant}y`, `${kana}ゃ ${kana}ゅ ${kana}ょ`, "auo");
}

// ō is most often おう and ē most often えい; the others repeat their vowel.
const LONG: Record<string, string> = { ā: "aa", â: "aa", ī: "ii", î: "ii", ū: "uu", û: "uu", ē: "ei", ê: "ei", ō: "ou", ô: "ou" };
// Particles are spelled as they were once said.
const PARTICLES: Record<string, string> = { wa: "は", o: "を", wo: "を", e: "へ" };

function wordToKana(word: string): string | undefined {
  let kana = "";
  let at = 0;
  while (at < word.length) {
    const rest = word.slice(at);
    const sound = [3, 2, 1].map((n) => rest.slice(0, n)).find((s) => SOUNDS.has(s));
    if (sound) {
      kana += SOUNDS.get(sound);
      at += sound.length;
    } else if (rest[0] === "-" && kana) {
      kana += "ー";
      at += 1;
    } else if (/^n'/.test(rest)) {
      kana += "ん";
      at += 2;
    } else if (rest[0] === "n" || /^m[bmp]/.test(rest)) {
      // Old spellings write ん as m before b, m and p: shimbun.
      kana += "ん";
      at += 1;
    } else if (/^([bcdfghjkprstvz])\1/.test(rest) || rest.startsWith("tch")) {
      kana += "っ";
      at += 1;
    } else return undefined;
  }
  return kana;
}

// The text in hiragana, or undefined when it cannot be romaji all the way through.
export function romajiToKana(text: string): string | undefined {
  const plain = text.trim().normalize("NFC").toLowerCase().replace(/[āâīîūûēêōô]/g, (c) => LONG[c]!).replace(/’/g, "'");
  if (!/^[a-z][a-z' .,?!-]*$/.test(plain)) return undefined;
  const words = plain.split(" ").filter(Boolean);
  let kana = "";
  for (const word of words) {
    const [, letters, mark] = /^(.*?)([.,?!]*)$/.exec(word)!;
    const sounds = words.length > 1 && PARTICLES[letters!] ? PARTICLES[letters!] : wordToKana(letters!);
    if (sounds === undefined) return undefined;
    kana += sounds + mark!.replace(/[.,?!]/g, (c) => ({ ".": "。", ",": "、", "?": "？", "!": "！" })[c]!);
  }
  return kana;
}

const VOWELS = ["あかがさざただなはばぱまやらわゃぁ", "いきぎしじちぢにひびぴみりぃ", "うくぐすずつづぬふぶぷむゆるゅゔぅ", "えけげせぜてでねへべぺめれぇ", "おこごそぞとどのほぼぽもよろをょぉ"];
const vowelOf = (kana: string) => VOWELS.findIndex((row) => row.includes(kana));

// Loanwords write a long vowel as ー whatever was typed: こうひい and こおひい are コーヒー.
function withLongMarks(kana: string): string {
  const chars = [...kana];
  return chars
    .map((char, i) => {
      const before = i > 0 ? vowelOf(chars[i - 1]!) : -1;
      const long = before >= 0 && ("あいうえお"[before] === char || (before === 4 && char === "う") || (before === 3 && char === "い"));
      return long ? "ー" : char;
    })
    .join("");
}

// "ti" may stand for ち or, in a loanword, for ティ.
const BORROWED: Record<string, string> = { ち: "てぃ", ぢ: "でぃ", を: "うぉ" };
const borrowed = (kana: string) => kana.replace(/[ちぢ](?![ゃゅょぇ])|を/g, (c) => BORROWED[c]!);

// The ways the kana can be written in the dictionary.
const spellings = (kana: string) => [kana, ...[kana, withLongMarks(kana), withLongMarks(borrowed(kana))].map(toKatakana)];

// The kana with one vowel made longer, in every place and way it can be: ときょ → とうきょ, とーきょ, ときょう….
function lengthened(kana: string): string[] {
  const chars = [...kana];
  return chars.flatMap((char, i) => {
    const vowel = vowelOf(char);
    // き in きょ has no vowel of its own to lengthen, and a vowel already long stays as it is.
    if (vowel < 0 || /[ゃゅょぁぃぅぇぉー]/.test(chars[i + 1] ?? "")) return [];
    const ways = ["ー", "あいうえお"[vowel]!, ...(vowel === 4 ? ["う"] : []), ...(vowel === 3 ? ["い"] : [])];
    return ways.map((way) => [...chars.slice(0, i + 1), way, ...chars.slice(i + 1)].join(""));
  });
}

// The kana with one n taken for ん before a vowel or y, whose mark (gen'in, hon'ya) is mostly left out:
// げにん → げんいん, ほにゃ → ほんや.
const APART: Record<string, string> = { な: "んあ", に: "んい", ぬ: "んう", ね: "んえ", の: "んお", にゃ: "んや", にゅ: "んゆ", にょ: "んよ" };
const separated = (kana: string): string[] =>
  [...kana.matchAll(/に[ゃゅょ]|[なにぬねの](?![ゃゅょ])/g)]
    .filter(({ index }) => index > 0)
    .map(({ 0: n, index }) => kana.slice(0, index) + APART[n]! + kana.slice(index + n.length));

const LIMIT = 8;
// Longer than this it is a sentence, not a word with its long vowels left out.
const LONGEST = 12;

// The dictionary's words said like the kana, those written with common kanji first. Tokyo and ramen
// are often typed without their long vowels, so up to two are tried when nothing is said as typed.
export function wordsForKana(
  kana: string,
  lookup: (kana: string) => Entry[],
  frequency?: (char: string) => number | undefined,
): Entry[] {
  const find = (said: string[]) => [...new Set([...new Set(said.flatMap(spellings))].flatMap(lookup))];
  const apart = kana.length <= LONGEST ? separated(kana) : [];
  let said = [kana, ...apart];
  let found = find(said);
  const asTyped = new Set(find([kana]));
  for (let more = 0; more < 2 && found.length === 0 && kana.length <= LONGEST; more++) {
    said = [...new Set(said.flatMap(lengthened))];
    found = find(said);
  }
  // A word is as common as its rarest kanji; one written in kana comes between.
  const rank = (entry: Entry) => {
    const kanji = [...(entry.kanji[0] ?? "")].filter((c) => /\p{Script=Han}/u.test(c));
    return kanji.length > 0 ? Math.max(...kanji.map((c) => frequency?.(c) ?? 3000)) : 800;
  };
  // Kanji given to a loanword, such as 珈琲, are seldom used.
  const written = (entry: Entry) => (/\p{Script=Katakana}/u.test(entry.kana[0] ?? "") ? { ...entry, kanji: [] } : entry);
  const ranked = (list: Entry[]) => list.map(written).sort((a, b) => rank(a) - rank(b));
  // What is said just as typed comes before what an ん was guessed for.
  return [...ranked(found.filter((e) => asTyped.has(e))), ...ranked(found.filter((e) => !asTyped.has(e)))].slice(0, LIMIT);
}
