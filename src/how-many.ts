// 何人 and にじ: a counter asked about with 何, and one with its number written in kana, each as one word.
import { numbersIn } from "./numbers";
import { toKatakana } from "./script";

export type Counted = { reading: string; meaning: string };

// How 何 and its counter are said, and what is asked.
const ASKED: Record<string, [reading: string, meaning: string]> = {
  何時: ["なんじ", "what time"],
  何時間: ["なんじかん", "how many hours"],
  何分: ["なんぷん", "how many minutes"],
  何年: ["なんねん", "what year; how many years"],
  何月: ["なんがつ", "which month"],
  何日: ["なんにち", "what day of the month; how many days"],
  何曜日: ["なんようび", "what day of the week"],
  何週間: ["なんしゅうかん", "how many weeks"],
  何人: ["なんにん", "how many people"],
  何歳: ["なんさい", "how old"],
  何才: ["なんさい", "how old"],
  何回: ["なんかい", "how many times"],
  何度: ["なんど", "how many times; how many degrees"],
  何番: ["なんばん", "what number"],
  何階: ["なんがい", "which floor"],
  何本: ["なんぼん", "how many (long things)"],
  何枚: ["なんまい", "how many (flat things)"],
  何個: ["なんこ", "how many (small things)"],
  何冊: ["なんさつ", "how many (books)"],
  何匹: ["なんびき", "how many (small animals)"],
  何杯: ["なんばい", "how many (cups, glasses or bowls)"],
  何台: ["なんだい", "how many (machines or vehicles)"],
};

const DIGITS = [..."一二三四五六七八九十", "十一", "十二"];
const COUNTERS = ["時", "時半", "時間", "人", "歳", "回", "本", "枚", "個", "冊", "匹", "杯", "階", "年", "月"];
const MINUTES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
// Sounds that are a word of their own at least as often: 日本, 一杯 for "full", 誤解.
const OTHERS = new Set(["にほん", "いっぱい", "ごかい", "いっさい", "ひとり", "ふたり"]);

const asked = new Map(Object.entries(ASKED).map(([text, [reading, meaning]]) => [text, { reading, meaning }]));

let kana: Map<string, Counted> | undefined;

// Such words by how they are written in kana.
export function countedInKana(): Map<string, Counted> {
  if (kana) return kana;
  kana = new Map([...asked.values()].map((counted) => [counted.reading, counted]));
  const written = [...COUNTERS.flatMap((counter) => DIGITS.map((digit) => digit + counter)), ...MINUTES.map((n) => `${n}分`)];
  for (const text of written) {
    const [note] = numbersIn(text);
    if (note?.text !== text || OTHERS.has(note.reading)) continue;
    // さんかい is three times and, by many, the third floor.
    const same = kana.get(note.reading);
    if (same) same.meaning += "; " + note.meaning;
    if (same) continue;
    kana.set(note.reading, { reading: note.reading, meaning: note.meaning });
  }
  return kana;
}

type Token = { surface_form: string; basic_form: string; pos: string; pos_detail_1: string; reading?: string; pronunciation?: string; meaning?: string; word_type?: string };

const TIME = /[時分年月日]|曜日|週間/;
// What tells にじ as a time from にじ as a rainbow.
const AFTER_TIME = new Set(["に", "から", "まで", "です", "だ", "ごろ", "の"]);
const AFTER_THING = new Set(["が", "を"]);
const HOUR = /じ(はん)?$/;

// Puts 何 and its counter together, and tells what a counted word in kana means.
export function joinCounted<T extends Token>(tokens: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const next = tokens[i + 1]?.surface_form ?? "";
    if (token.surface_form === "何") {
      const longer = next + (tokens[i + 2]?.surface_form ?? "");
      const counter = [longer, next].find((text) => text && asked.has("何" + text));
      if (counter) {
        i += counter === next ? 1 : 2;
        const text = "何" + counter;
        const { reading, meaning } = asked.get(text)!;
        const said = toKatakana(reading);
        out.push({ ...token, surface_form: text, basic_form: text, pos: "名詞", pos_detail_1: TIME.test(text) ? "副詞可能" : "数", reading: said, pronunciation: said, meaning: asMeant(meaning, tokens[i + 1]) });
        continue;
      }
    }
    const counted = token.pos === "名詞" ? countedInKana().get(token.surface_form) : undefined;
    if (counted && (HOUR.test(token.surface_form) ? AFTER_TIME.has(next) || (token.word_type === "UNKNOWN" && !AFTER_THING.has(next)) : token.word_type === "UNKNOWN")) {
      out.push({ ...token, basic_form: token.surface_form, pos_detail_1: "副詞可能", meaning: asMeant(counted.meaning, tokens[i + 1]) });
    } else {
      out.push(token);
    }
  }
  return out;
}

// 何度も is many times.
const asMeant = (meaning: string, next?: Token) => (next?.surface_form === "も" ? meaning.replace(/^how many ([^;]*).*/, "many $1") : meaning);
