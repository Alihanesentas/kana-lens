// Sentences written in kana alone, as in a beginner's book or typed as romaji. The word splitter's
// dictionary knows most nouns only by their kanji, so it cuts みず (水) into み and ず. Here such nouns
// are offered to it by their sound as well.
import { countedInKana } from "./how-many";
import ViterbiNode from "kuromoji/src/viterbi/ViterbiNode";
import type { Entry } from "./dictionary";
import type { Lattice, SplitterParts } from "kuromoji/src/Tokenizer";
import { toHiragana, toKatakana } from "./script";

const HAN = /\p{Script=Han}/u;
const HIRAGANA = /^\p{Script=Hiragana}[\p{Script=Hiragana}ー]+$/u;
const KATAKANA = /^[\p{Script=Katakana}ー]{2,}$/u;
// What a word costs more for being written in kana though it has kanji.
const PENALTY = 1000;
// Sounds that are nearly always two words: はい、そう and not 配送, じゃあ、また and not 数多.
const TWO_WORDS = new Set(["はいそう", "あまた"]);
// Rare words that hardly ever are what is written, but everyday ones side by side: めが is 目が and no
// mega, くねる the end of はやくねる.
const SELDOM = new Set(["めが", "きが", "じする", "くねる", "かいひ", "のき", "てにもつ", "でかく", "かかん", "いひ", "ちちと", "かと", "はつ", "むい", "ふつ", "にくが"]);
const UNLIKELY = 8000;
// Nouns of a single sound, which no entry of the splitter's has in kana but as particles and endings.
const SHORT: Record<string, string> = { め: "目", て: "手", は: "歯", せ: "背", き: "木", ひ: "日", え: "絵", じ: "字", ち: "血" };
const SHORT_PENALTY = 1500;
const DAYS = ["ふつか", "みっか", "よっか", "むいか", "ようか", "ここのか", "とおか", "はつか"];
const DAY_COST = 3500;
const LONGEST = 10;
const [AT_ONCE, REST] = [500, 20];
const KINDS = ["名詞", "形容詞", "副詞", "感動詞"];
const LEFT_OUT = ["非自立", "接尾", "数"];
// No word starts with a small ゃ, though the splitter would have じし and ょ for じしょ (辞書).
const SMALL = /^[ゃゅょ]/;
const NEVER = 20000;
// To the splitter an unknown word is the whole rest of the sentence. It may be shorter here, and the
// more of the sentence it takes, the less likely it is.
const GROWTH = 1500;
// What a word that only our own dictionary knows costs, such as 誕生日. It goes by the splitter's entry
// for an unknown noun in hiragana.
const UNKNOWN_NOUN = "HIRAGANA,名詞,一般";
const HIRAGANA_KIND = 6;
const OWN_COST = 5500;
// さんぼん and なんにん are said more often than most words.
const COUNTED_COST = 3500;
// The splitter would sooner cut は and いって than read はいって (入って).
const VERB_BONUS = 2500;

// The splitter reads 日本 as ニッポン.
const READ_AS: Record<string, string> = { 日本: "ニホン" };

type Offered = { id: number; left: number; right: number; cost: number; type: "KNOWN" | "UNKNOWN" };

function ownNoun(unknown: SplitterParts["unknown_dictionary"], cost: number): Offered {
  const id = unknown.target_map[HIRAGANA_KIND]!.map(Number).find((i) => unknown.getFeatures(String(i)).startsWith(UNKNOWN_NOUN))!;
  return { id, left: unknown.dictionary.getShort(id), right: unknown.dictionary.getShort(id + 2), cost, type: "UNKNOWN" };
}

// The splitter's own entries for a word of the dictionary, added by their sound in hiragana.
function offer(sounds: Map<string, Offered[]>, { viterbi_builder: { trie }, token_info_dictionary: info, unknown_dictionary: unknown }: SplitterParts, { kanji, kana, pos: kinds, common }: Entry) {
  const entriesOf = (written: string) => {
    const place = trie.lookup(written);
    const ids = place < 0 ? [] : (info.target_map[place] ?? []).map(Number);
    return ids.map((id) => ({ id, features: info.getFeatures(String(id)).split(",") }));
  };
  // きのう is known as it is, for 昨日, and so 機能 stays out; いたい hurts, and is no 遺体.
  // あに is here an adverb of old texts.
  const known = (sound: string) =>
    sound !== "あに" &&
    entriesOf(sound).some(({ features: [, pos, detail, , , , form] }) => detail === "副詞可能" || (pos === "形容詞" && detail === "自立") || pos === "副詞" || (pos === "動詞" && form === "基本形"));
  // デパート is typed as depaato, which gives でぱーと.
  const loans = kana.filter((k) => KATAKANA.test(k) && !kana.includes(toHiragana(k)));
  const written = [...kanji, ...loans];
  const said = [...kana, ...loans.map(toHiragana)].filter((k) => HIRAGANA.test(k) && !TWO_WORDS.has(k) && k.length <= LONGEST);
  if (said.length === 0) return;
  const [sound] = said;
  if (loans.length === 0 && common && kinds?.includes("n") && sound!.length > 3 && ![...kanji, ...kana].some((k) => entriesOf(k).length > 0)) {
    sounds.set(sound!, [...(sounds.get(sound!) ?? []), ownNoun(unknown, OWN_COST)]);
    return;
  }
  for (const spelling of written) {
    for (const { id, features } of entriesOf(spelling)) {
      const [, pos, detail, , , , , , reading] = features;
      if (!KINDS.includes(pos!) || LEFT_OUT.includes(detail!)) continue;
      const sound = said.find((k) => toKatakana(k) === (READ_AS[spelling] ?? reading));
      if (!sound || (pos === "名詞" && detail !== "副詞可能" && known(sound))) continue;
      const list = sounds.get(sound) ?? [];
      if (list.some((other) => other.id === id)) continue;
      const cost = info.dictionary.getShort(id + 4) + PENALTY;
      list.push({ id, left: info.dictionary.getShort(id), right: info.dictionary.getShort(id + 2), cost, type: "KNOWN" });
      sounds.set(sound, list);
    }
  }
}

// Going through the dictionary takes long enough on a phone to be noticed, so it is done a piece at a
// time while nothing else happens, and what is left of it when a sentence needs it.
export function offerKana(parts: SplitterParts, entries: Entry[]) {
  const sounds = new Map<string, Offered[]>();
  for (const sound of countedInKana().keys()) sounds.set(sound, [ownNoun(parts.unknown_dictionary, COUNTED_COST)]);
  for (const day of DAYS) sounds.set(day, [ownNoun(parts.unknown_dictionary, DAY_COST)]);
  for (const [sound, kanji] of Object.entries(SHORT)) {
    const place = parts.viterbi_builder.trie.lookup(kanji);
    const dictionary = parts.token_info_dictionary;
    const id = (dictionary.target_map[place] ?? []).map(Number).find((i) => dictionary.getFeatures(String(i)).includes(",名詞,一般"));
    if (id === undefined) continue;
    const at = (offset: number) => dictionary.dictionary.getShort(id + offset);
    sounds.set(sound, [{ id, left: at(0), right: at(2), cost: at(4) + SHORT_PENALTY, type: "KNOWN" }]);
  }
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

  const info = parts.token_info_dictionary;
  const build = parts.getLattice.bind(parts);
  parts.getLattice = (text: string): Lattice => {
    const lattice = build(text);
    if (HAN.test(text) || !/\p{Script=Hiragana}{2}/u.test(text)) return lattice;
    learn(entries.length);
    for (const node of lattice.nodes_end_at.flat()) {
      if (!node || node.type === "BOS") continue;
      if (SMALL.test(node.surface_form) || TWO_WORDS.has(node.surface_form)) node.cost += NEVER;
      // ともだちにあう meets a friend, who does not suit anyone: 似合う follows は, も or よく.
      else if (SELDOM.has(node.surface_form) || (node.surface_form === "にあう" && node.start_pos > 1 && !/[はもく]/.test(text[node.start_pos - 2]!))) node.cost += UNLIKELY;
      else if (node.type === "UNKNOWN") {
        for (let length = 1; length < Math.min(node.length, LONGEST); length++) {
          lattice.append(new ViterbiNode(node.name, node.cost + GROWTH * (length - 1), node.start_pos, length, "UNKNOWN", node.left_id, node.right_id, node.surface_form.slice(0, length)));
        }
        node.cost += GROWTH * (node.length - 1);
      }
      else if (node.type === "KNOWN" && node.length > 2 && info.getFeatures(String(node.name)).includes(",動詞,自立,")) node.cost -= VERB_BONUS;
    }
    const chars = [...text];
    for (let from = 0; from < chars.length; from++) {
      for (let to = from + 1; to <= Math.min(from + LONGEST, chars.length); to++) {
        const sound = chars.slice(from, to).join("");
        if (SELDOM.has(sound)) continue;
        for (const { id, left, right, cost, type } of sounds.get(sound) ?? []) {
          lattice.append(new ViterbiNode(id, cost, from + 1, to - from, type, left, right, sound));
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
    if (!token.reading && HIRAGANA.test(token.surface_form)) return { ...token, reading: toKatakana(token.surface_form) };
    return bySound ? { ...token, surface_form: kana, basic_form: KATAKANA.test(token.surface_form) ? token.surface_form : kana, reading } : token;
  });
}
