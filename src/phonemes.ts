// Turns Japanese words into the sounds the Kokoro voice was trained on: the IPA written by misaki,
// its own text-to-sound step (https://github.com/hexgrad/misaki, ja.py and cutlet.py, MIT).
import { toHiragana } from "./script";

const SOUNDS: Record<string, string> = {
  ぁ: "a", あ: "a", ぃ: "i", い: "i", ぅ: "ɯ", う: "ɯ", ぇ: "e", え: "e", ぉ: "o", お: "o",
  か: "ka", が: "ɡa", き: "kʲi", ぎ: "ɡʲi", く: "kɯ", ぐ: "ɡɯ", け: "ke", げ: "ɡe", こ: "ko", ご: "ɡo",
  さ: "sa", ざ: "ʣa", し: "ɕi", じ: "ʥi", す: "sɨ", ず: "zɨ", せ: "se", ぜ: "ʣe", そ: "so", ぞ: "ʣo",
  た: "ta", だ: "da", ち: "ʨi", ぢ: "ʥi", つ: "ʦɨ", づ: "zɨ", て: "te", で: "de", と: "to", ど: "do",
  な: "na", に: "ɲi", ぬ: "nɯ", ね: "ne", の: "no",
  は: "ha", ば: "ba", ぱ: "pa", ひ: "çi", び: "bʲi", ぴ: "pʲi", ふ: "ɸɯ", ぶ: "bɯ", ぷ: "pɯ",
  へ: "he", べ: "be", ぺ: "pe", ほ: "ho", ぼ: "bo", ぽ: "po",
  ま: "ma", み: "mʲi", む: "mɯ", め: "me", も: "mo",
  ゃ: "ja", や: "ja", ゅ: "jɯ", ゆ: "jɯ", ょ: "jo", よ: "jo",
  ら: "ɾa", り: "ɾʲi", る: "ɾɯ", れ: "ɾe", ろ: "ɾo",
  ゎ: "βa", わ: "βa", ゐ: "i", ゑ: "e", を: "o", ゔ: "vɯ", ゕ: "ka", ゖ: "ke",
  いぇ: "je", うぃ: "βi", うぇ: "βe", うぉ: "βo",
  きぇ: "kʲe", きゃ: "kʲa", きゅ: "kʲɨ", きょ: "kʲo", ぎゃ: "ɡʲa", ぎゅ: "ɡʲɨ", ぎょ: "ɡʲo",
  くぁ: "kᵝa", くぃ: "kᵝi", くぇ: "kᵝe", くぉ: "kᵝo", ぐぁ: "ɡᵝa", ぐぃ: "ɡᵝi", ぐぇ: "ɡᵝe", ぐぉ: "ɡᵝo",
  しぇ: "ɕe", しゃ: "ɕa", しゅ: "ɕɨ", しょ: "ɕo", じぇ: "ʥe", じゃ: "ʥa", じゅ: "ʥɨ", じょ: "ʥo",
  ちぇ: "ʨe", ちゃ: "ʨa", ちゅ: "ʨɨ", ちょ: "ʨo", ぢゃ: "ʥa", ぢゅ: "ʥɨ", ぢょ: "ʥo",
  つぁ: "ʦa", つぃ: "ʦʲi", つぇ: "ʦe", つぉ: "ʦo", てぃ: "tʲi", てゅ: "tʲɨ", でぃ: "dʲi", でゅ: "dʲɨ", とぅ: "tɯ", どぅ: "dɯ",
  にぇ: "ɲe", にゃ: "ɲa", にゅ: "ɲɨ", にょ: "ɲo",
  ひぇ: "çe", ひゃ: "ça", ひゅ: "çɨ", ひょ: "ço", びゃ: "bʲa", びゅ: "bʲɨ", びょ: "bʲo", ぴゃ: "pʲa", ぴゅ: "pʲɨ", ぴょ: "pʲo",
  ふぁ: "ɸa", ふぃ: "ɸʲi", ふぇ: "ɸe", ふぉ: "ɸo", ふゅ: "ɸʲɨ", ふょ: "ɸʲo",
  みゃ: "mʲa", みゅ: "mʲɨ", みょ: "mʲo", りゃ: "ɾʲa", りゅ: "ɾʲɨ", りょ: "ɾʲo",
  ゔぁ: "va", ゔぃ: "vʲi", ゔぇ: "ve", ゔぉ: "vo", ゔゅ: "bʲɨ", ゔょ: "bʲo",
};

const SMALL = new Set("ゃゅょぁぃぅぇぉ");

// ん is said like the sound after it.
function moraicN(next: string | undefined): string {
  if (!next) return "ɴ";
  if ("mpb".includes(next[0]!)) return "m";
  if ("kɡ".includes(next[0]!)) return "ŋ";
  if (["ɲ", "ʨ", "ʥ"].some((s) => next.startsWith(s))) return "ɲ";
  if ("ntdɾz".includes(next[0]!)) return "n";
  return "ɴ";
}

const vowel = (char: string | undefined) => (char && SOUNDS[char]?.at(-1)?.replace("ɨ", "ɯ")) || undefined;

// A vowel that draws out the one before it, as in せんせい (seɴseː) and とうきょう (toːkʲoː).
// The dictionary writes most of these as ー already, but not all, and misaki always does.
// The last う of a verb is said: おもう is omoɯ.
function drawsOut(before: string | undefined, char: string, last: boolean, verb: boolean): boolean {
  const held = vowel(before);
  if (!held || !"あいうえお".includes(char) || (last && verb && char === "う")) return false;
  return held === vowel(char) || (held === "e" && char === "い") || (held === "o" && char === "う");
}

// The sounds of one word, from how it is pronounced, in kana.
export function wordSounds(pronunciation: string, verb = false): string {
  const kana = [...toHiragana(pronunciation)];
  let out = "";
  kana.forEach((char, i) => {
    const before = kana[i - 1];
    const after = kana[i + 1];
    if (drawsOut(before, char, i === kana.length - 1, verb)) out += "ː";
    else if (before && SOUNDS[before + char]) out += SOUNDS[before + char];
    else if (after && SOUNDS[char + after]) return;
    else if (after && SMALL.has(after)) {
      if (char !== "っ" && SOUNDS[char]) out += SOUNDS[char].slice(0, -1) + SOUNDS[after];
    } else if (SMALL.has(char) && before) return;
    else if (char === "ー") out += "ː";
    else if (char === "っ") out += "ʔ";
    else if (char === "ん") out += moraicN(after && SOUNDS[after]);
    else out += SOUNDS[char] ?? "";
  });
  return out;
}

const MARKS: Record<string, string> = {
  "。": ".", "、": ",", "？": "?", "！": "!", "：": ":", "；": ";", "，": ",",
  ".": ".", ",": ",", "?": "?", "!": "!", ":": ":", ";": ";",
  "「": "“", "」": "”", "『": "“", "』": "”", "（": "«", "）": "»", "(": "«", ")": "»", "〜": "—", "～": "—", "…": "…",
};

export type Spoken = { surface: string; pronunciation?: string; pos?: string };

// 何 is なん before d, n and t sounds: 何ですか.
function said({ surface, pronunciation }: Spoken, next?: Spoken): string {
  const kana = pronunciation ?? surface;
  if (surface === "何" && kana === "ナニ" && /^[ダデドナニヌネノタテト]/.test(next?.pronunciation ?? "")) return "ナン";
  return kana;
}

// Whether a word is said together with the one before it: an ending such as ます after its verb
// (のります), or a word after its prefix (おてあらい).
const together = (word: Spoken, before?: Spoken) =>
  before?.pos === "接頭詞" || (word.pos === "助動詞" && ["動詞", "助動詞"].includes(before?.pos ?? ""));

// The sounds of a sentence: words apart, marks against the word before them, as misaki writes them.
export function sentenceSounds(words: Spoken[]): string {
  let out = "";
  words.forEach((word, i) => {
    const { surface } = word;
    const mark = [...surface].map((c) => MARKS[c] ?? "").join("");
    if (mark && mark.length === [...surface].length) {
      out = out.trimEnd() + mark + (/[“«]$/.test(mark) ? "" : " ");
      return;
    }
    const sounds = wordSounds(said(word, words[i + 1]), word.pos === "動詞");
    if (!sounds) return;
    if (together(word, words[i - 1])) out = out.trimEnd();
    out += sounds + " ";
  });
  // A small tsu holds the next sound, so it is not split from it.
  return out
    .trim()
    .replace(/ +/g, " ")
    .replace(/(?<![!",.:;?»—…”]) (?=ʔ)|(?<=ʔ) (?!["«“])/g, "");
}
