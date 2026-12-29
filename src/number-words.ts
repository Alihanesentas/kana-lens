// A number and its counter as one word, said the way they are said together: the word splitter cuts
// 二人 in two and reads it ニ ニン, and leaves digits without a reading.
import type kuromoji from "kuromoji";
import { numbersIn, readNumber } from "./numbers";
import { toKatakana } from "./script";

export type NumberToken = kuromoji.IpadicFeatures & { meaning?: string };

// Dates and times are read a part at a time: 2026年, 12月, 31日.
const PARTS = /(?<=[年月日時])(?=[\d０-９〇一二三四五六七八九十])|(?<=午[前後])/;
const WHEN = /([年月日時分秒]|時半)間?$|\d[:：]\d/;

type Part = { text: string; reading: string; meaning: string };

const HALF_DAYS: Record<string, { reading: string; meaning: string }> = {
  午前: { reading: "ごぜん", meaning: "" },
  午後: { reading: "ごご", meaning: "" },
};
const partial = (text: string) => HALF_DAYS[text] ?? numbersIn(text)[0] ?? { reading: "", meaning: "" };

function partsOf(text: string, reading: string, meaning: string): Part[] {
  const cut = text.split(PARTS);
  let said = 0;
  let before = "";
  return cut.map((part, i) => {
    before += part;
    const until = i === cut.length - 1 ? { reading, meaning } : partial(before);
    const own = until.reading.slice(said);
    said = until.reading.length;
    return { text: part, reading: own, meaning: until.meaning };
  });
}

const wordOf = ({ text, reading, meaning }: Part, first: kuromoji.IpadicFeatures): NumberToken => {
  const kana = toKatakana(reading);
  return {
    ...first,
    surface_form: text,
    basic_form: text,
    pos: "名詞",
    pos_detail_1: WHEN.test(text) || text in HALF_DAYS ? "副詞可能" : "数",
    conjugated_type: "*",
    conjugated_form: "*",
    reading: kana,
    pronunciation: kana,
    meaning: meaning || undefined,
  };
};

// A word of the splitter's and where it stands. Its own places count 🍣 as one character, strings as two.
type Placed = { token: NumberToken; start: number; end: number };

function placed(text: string, tokens: kuromoji.IpadicFeatures[]): Placed[] {
  let at = 0;
  return tokens.map((token) => {
    const start = Math.max(text.indexOf(token.surface_form, at), at);
    at = start + token.surface_form.length;
    return { token, start, end: at };
  });
}

// 3 in 3年生 and a number on its own. One that starts with 0 or is part of a phone number is a code,
// said digit by digit.
function plainNumber({ token, start, end }: Placed, text: string): NumberToken {
  const digits = token.surface_form.normalize("NFKC");
  // 年生 is a word of its own to the splitter: 4年生 is よねんせい, as 4年 is よねん.
  if (/^[4四]$/.test(digits) && text.startsWith("年生", end)) return { ...token, reading: "ヨ", pronunciation: "ヨ" };
  const around = [text[start - 1] ?? "", text[end] ?? ""];
  if (!/^(0|[1-9]\d{0,7})$/.test(digits) || around.some((char) => /[-‐−ー.,:/]/.test(char))) return token;
  const reading = toKatakana(readNumber(Number(digits)));
  return { ...token, reading, pronunciation: reading };
}

// Only where the number starts and ends with a word of the splitter's.
export function joinNumbers(text: string, tokens: kuromoji.IpadicFeatures[]): NumberToken[] {
  const words = placed(text, tokens);
  const ends = new Set(words.flatMap(({ start, end }) => [start, end]));
  const joined: NumberToken[] = [];
  let next = 0;
  let at = 0;
  for (const note of numbersIn(text, (place) => ends.has(place))) {
    const start = text.indexOf(note.text, at);
    at = start + note.text.length;
    while (next < words.length && words[next]!.start < start) joined.push(plainNumber(words[next++]!, text));
    const inside: Placed[] = [];
    while (next < words.length && words[next]!.start < at) inside.push(words[next++]!);
    const whole = inside[0]?.start === start && inside.at(-1)!.end === at;
    const parts = whole ? partsOf(note.text, note.reading, note.meaning) : [];
    // A part whose own reading is not known leaves the splitter's words as they are.
    if (parts.length > 0 && parts.every((part) => part.reading)) joined.push(...parts.map((part) => wordOf(part, inside[0]!.token)));
    else joined.push(...inside.map((word) => plainNumber(word, text)));
  }
  return [...joined, ...words.slice(next).map((word) => plainNumber(word, text))];
}
