// Sentences written in kana alone, as in a beginner's book or typed as romaji. The word splitter's
// dictionary knows most nouns only by their kanji, so it cuts みず (水) into み and ず. Here such nouns
// are offered to it by their sound as well.
import ViterbiNode from "kuromoji/src/viterbi/ViterbiNode";
import type { Entry } from "./dictionary";
import type { Lattice, SplitterParts } from "kuromoji/src/Tokenizer";
import { toHiragana, toKatakana } from "./script";

const HAN = /\p{Script=Han}/u;
const HIRAGANA = /^\p{Script=Hiragana}[\p{Script=Hiragana}ー]+$/u;
// What a word costs more for being written in kana though it has kanji.
const PENALTY = 1000;
const LONGEST = 10;
const [AT_ONCE, REST] = [500, 20];
const KINDS = ["名詞", "形容詞", "副詞", "感動詞"];
const LEFT_OUT = ["非自立", "接尾", "数", "代名詞"];

// The splitter reads 日本 as ニッポン.
const READ_AS: Record<string, string> = { 日本: "ニホン" };

type Offered = { id: number; left: number; right: number; cost: number };

// The splitter's own entries for a word of the dictionary, added by their sound in hiragana.
function offer(sounds: Map<string, Offered[]>, { viterbi_builder: { trie }, token_info_dictionary: info }: SplitterParts, { kanji, kana }: Entry) {
  const entriesOf = (written: string) => {
    const place = trie.lookup(written);
    const ids = place < 0 ? [] : (info.target_map[place] ?? []).map(Number);
    return ids.map((id) => ({ id, features: info.getFeatures(String(id)).split(",") }));
  };
  // きのう is known as it is, for 昨日, and so 機能 stays out; いたい hurts, and is no 遺体.
  const known = (sound: string) =>
    entriesOf(sound).some(({ features: [, pos, detail, , , , form] }) => detail === "副詞可能" || pos === "形容詞" || pos === "副詞" || (pos === "動詞" && form === "基本形"));
  const said = kana.filter((k) => HIRAGANA.test(k) && k.length <= LONGEST);
  if (said.length === 0) return;
  for (const written of kanji) {
    for (const { id, features } of entriesOf(written)) {
      const [, pos, detail, , , , , , reading] = features;
      if (!KINDS.includes(pos!) || LEFT_OUT.includes(detail!)) continue;
      const sound = said.find((k) => toKatakana(k) === (READ_AS[written] ?? reading));
      if (!sound || (pos === "名詞" && detail !== "副詞可能" && known(sound))) continue;
      const list = sounds.get(sound) ?? [];
      if (list.some((other) => other.id === id)) continue;
      const cost = info.dictionary.getShort(id + 4) + PENALTY;
      list.push({ id, left: info.dictionary.getShort(id), right: info.dictionary.getShort(id + 2), cost });
      sounds.set(sound, list);
    }
  }
}

// Going through the dictionary takes long enough on a phone to be noticed, so it is done a piece at a
// time while nothing else happens, and what is left of it when a sentence needs it.
export function offerKana(parts: SplitterParts, entries: Entry[]) {
  const sounds = new Map<string, Offered[]>();
  let next = 0;
  const learn = (until: number) => {
    for (; next < Math.min(until, entries.length); next++) offer(sounds, parts, entries[next]!);
  };
  const later = () => {
    if (next >= entries.length) return;
    learn(next + AT_ONCE);
    setTimeout(later, REST);
  };
  setTimeout(later, REST);

  const build = parts.getLattice.bind(parts);
  parts.getLattice = (text: string): Lattice => {
    const lattice = build(text);
    if (HAN.test(text) || !/\p{Script=Hiragana}{2}/u.test(text)) return lattice;
    learn(entries.length);
    const chars = [...text];
    for (let from = 0; from < chars.length; from++) {
      for (let to = from + 2; to <= Math.min(from + LONGEST, chars.length); to++) {
        const sound = chars.slice(from, to).join("");
        for (const { id, left, right, cost } of sounds.get(sound) ?? []) {
          lattice.append(new ViterbiNode(id, cost, from + 1, to - from, "KNOWN", left, right, sound));
        }
      }
    }
    return lattice;
  };
}

type Token = { surface_form: string; basic_form: string; reading?: string };

// A noun found by its sound comes back as its kanji; here it is written as in the text again, and the
// dictionary is left to tell which word of that sound it is.
export function asWritten<T extends Token>(text: string, tokens: T[]): T[] {
  let at = 0;
  return tokens.map((token) => {
    const reading = READ_AS[token.surface_form] ?? token.reading ?? "";
    const kana = toHiragana(reading);
    const bySound = !text.startsWith(token.surface_form, at) && kana !== "" && text.startsWith(kana, at);
    at += (bySound ? kana : token.surface_form).length;
    return bySound ? { ...token, surface_form: kana, basic_form: kana, reading } : token;
  });
}
