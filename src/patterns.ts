// Grammar that takes several words: 〜てもいい is permission, which て, も and いい on their cards do not tell.
import { element } from "./dom";
import { sentencesOf } from "./marks";
import type { Word } from "./words";

export type Pattern = { name: string; text: string; meaning: string };

// Each word as a letter for its kind and its dictionary form, so that patterns can be written over them:
// V verb, A い adjective, X ending, J what joins sentences (て, ば), P other particles, S what is said to
// be so (行くそうだ), L how it looks (おいしそう), N other nouns.
function kindOf({ pos, detail, base }: Word): string {
  if (pos === "助詞") return detail === "接続助詞" ? "J" : "P";
  if (base === "そう" && pos === "名詞") return detail === "特殊" ? "S" : "L";
  return { 動詞: "V", 形容詞: "A", 助動詞: "X", 名詞: "N" }[pos] ?? "O";
}

const NOT = "(?: X:ない| X:ます X:ん)";
const TE = " J:[てで]";
const DONE = " X:た";

// A longer pattern stands before the shorter ones it holds.
const PATTERNS: [name: string, words: string, meaning: string][] = [
  ["まだ〜ていない", ` O:まだ(?: [^ ]+){1,3}?${TE} V:いる${NOT}`, "have not yet done"],
  ["〜たり〜たりする", ` [VA]:[^ ]+(?: X:[^ ]+)? P:[ただ]り(?: [^ ]+){1,3}? P:[ただ]り V:する`, "do things like … and …"],
  ["〜ば〜ほど", ` [VA]:[^ ]+ J:ば [VA]:[^ ]+ P:ほど`, "the more …, the more …"],
  ["〜しか〜ない", ` [^ ]+ P:しか(?: [^ ]+){1,3}?${NOT}`, "only; nothing but"],
  ["〜ないでください", ` X:ない J:で V:くださる`, "please do not"],
  // The word splitter cuts いただけ as い + た + だけ.
  ["〜ていただけませんか", `${TE} V:いる X:た P:だけ X:ます X:ん P:か`, "could you please"],
  ["〜ていただけませんか", `${TE} V:(?:いただける|頂ける) X:ます X:ん P:か`, "could you please"],
  ["〜ないでほしい", ` X:ない J:で A:(?:ほしい|欲しい)`, "want someone not to"],
  ["〜てください", `${TE} V:くださる`, "please do"],
  ["〜なくてもいい", ` [XA]:ない${TE} P:も A:(?:いい|よい|良い)`, "do not have to"],
  ["〜てもいい", `${TE} P:も A:(?:いい|よい|良い)`, "may; it is all right to"],
  ["〜なければならない", ` X:ない(?: J:ば| J:と| J:て P:は) V:(?:なる|いける)${NOT}`, "must; have to"],
  ["〜なければならない", ` X:なきゃ`, "must; have to"],
  ["〜てはいけない", `${TE} P:は V:(?:いける|なる)${NOT}`, "must not"],
  ["〜たことがある", `${DONE} N:(?:こと|事) P:[がは] V:(?:ある|有る)`, "have done before"],
  ["〜ことができる", ` V:[^ ]+ N:(?:こと|事) P:[がは] V:(?:できる|出来る)`, "can; be able to"],
  ["〜たほうがいい", `${DONE} N:(?:ほう|方) P:が A:(?:いい|よい|良い)`, "had better; should"],
  ["〜ないほうがいい", ` X:ない N:(?:ほう|方) P:が A:(?:いい|よい|良い)`, "had better not"],
  ["〜ことにする", ` [VX]:[^ ]+ N:(?:こと|事) P:に V:する`, "decide to"],
  ["〜ことになる", ` [VX]:[^ ]+ N:(?:こと|事) P:に V:なる`, "it is decided that; end up"],
  ["〜ようになる", ` [VX]:[^ ]+ N:(?:よう|様) P:に V:なる`, "come to; reach the point of"],
  ["〜ようにする", ` [VX]:[^ ]+ N:(?:よう|様) P:に V:する`, "make sure to"],
  ["〜ようと思う", ` X:う P:と V:(?:思う|おもう)`, "be thinking of doing"],
  ["〜ようとする", ` X:う P:と V:する`, "try to; be about to"],
  ["〜と思う", ` P:と V:(?:思う|おもう)`, "think that"],
  ["〜てしまう", `${TE} V:(?:しまう|仕舞う)`, "do completely, or to one’s regret"],
  ["〜ておく", `${TE} V:(?:おく|置く)`, "do ahead of time"],
  ["〜てみる", `${TE} V:みる`, "try doing and see"],
  ["〜てほしい", `${TE} A:(?:ほしい|欲しい)`, "want someone to"],
  ["〜てもらう", `${TE} V:(?:もらう|貰う)`, "have someone do, as a favour"],
  ["〜てくれる", `${TE} V:(?:くれる|呉れる)`, "someone does for me"],
  ["〜てあげる", `${TE} V:(?:あげる|上げる)`, "do for someone"],
  ["〜てある", `${TE} V:ある`, "has been done and stays so"],
  ["〜ている", `${TE} V:いる`, "be doing, or be in that state"],
  ["〜てから", `${TE} P:から`, "after doing"],
  ["〜た後で", `${DONE} N:(?:後|あと) P:で`, "after doing"],
  ["〜前に", ` V:[^ ]+ N:(?:前|まえ) P:に`, "before doing"],
  ["〜ながら", ` J:ながら`, "while doing"],
  ["〜かもしれない", ` P:かも V:(?:しれる|知れる)${NOT}`, "may; might"],
  ["〜でしょう", ` X:(?:です|だ) X:う`, "probably; I suppose"],
  ["〜はず", ` [VAX]:[^ ]+ N:(?:はず|筈)`, "should be; is expected to"],
  ["〜つもり", ` [VX]:[^ ]+ N:(?:つもり|積もり)`, "intend to"],
  ["〜ために", ` N:(?:ため|為) P:に`, "in order to; because of"],
  ["〜たばかり", `${DONE} P:ばかり`, "have only just done"],
  ["〜そうだ", ` S:そう`, "I hear that"],
  ["〜そう", ` L:そう`, "looks like; seems about to"],
  ["〜ませんか", ` X:ます X:ん P:か`, "won’t you?; shall we?"],
  ["〜ましょう", ` X:ます X:う`, "let’s; shall I?"],
  ["〜に行く", ` V:[^ ]+ P:に V:(?:行く|いく|来る|くる)`, "go or come to do"],
  ["〜すぎる", ` V:(?:すぎる|過ぎる)`, "too much"],
  ["〜やすい", ` V:[^ ]+ A:やすい`, "easy to"],
  ["〜にくい", ` V:[^ ]+ A:にくい`, "hard to"],
  ["〜くなる", ` A:[^ ]+ V:なる`, "become"],
  ["〜になる", ` N:[^ ]+ P:に V:なる`, "become"],
  ["〜にする", ` N:[^ ]+ P:に V:する`, "make it so; decide on"],
  ["〜ないで", ` X:ない J:で`, "without doing"],
  ["〜ずに", ` X:ぬ P:に`, "without doing"],
  ["〜のに", ` J:のに`, "although"],
  ["〜のに", ` [VAX]:[^ ]+ N:の P:に`, "although; or, for doing"],
  ["〜について", ` P:について`, "about; concerning"],
  ["〜によって", ` P:によって`, "by; depending on"],
  ["〜として", ` P:として`, "as; in the role of"],
];
const FINDERS = PATTERNS.map(([name, words, meaning]) => ({ name, meaning, words: new RegExp(`${words}(?= |$)`, "g") }));

type Item = { word: number; text: string };

// 待って is one word here, though its て is what patterns ask for.
function itemsOf(words: Word[]): Item[] {
  return words.flatMap((word, i) => {
    // The だ of 飲んだ is た, and not the だ that is "is".
    const base = word.surface === "なきゃ" ? word.surface : word.conjugation === "特殊・タ" ? "た" : word.base;
    const items = [{ word: i, text: ` ${kindOf(word)}:${base}` }];
    const joined = ["動詞", "形容詞", "助動詞"].includes(word.pos) && /っ([てた])$/.exec(word.surface);
    if (joined) items.push({ word: i, text: joined[1] === "て" ? " J:て" : " X:た" });
    return items;
  });
}

// Endings and particles are said of the word before them, and する of its noun: 勉強するために.
const leans = (word: Word, before?: Word) =>
  word.pos === "助詞" || word.pos === "助動詞" || ["接尾", "非自立", "特殊"].includes(word.detail ?? "") ||
  (word.base === "する" && before?.detail === "サ変接続");

// No pattern reaches over the end of a sentence. Each is told of once.
export function patternsIn(words: Word[]): Pattern[] {
  const all = sentencesOf(words).flatMap(patternsOf);
  return all.filter((pattern, i) => all.findIndex((p) => p.name === pattern.name) === i);
}

function patternsOf(words: Word[]): Pattern[] {
  const items = itemsOf(words);
  // Where each item starts in the line.
  const starts = new Map<number, number>();
  let line = "";
  items.forEach((item, i) => {
    starts.set(line.length, i);
    line += item.text;
  });
  starts.set(line.length, items.length);

  const spans: (Pattern & { from: number; to: number })[] = [];
  for (const { name, meaning, words: pattern } of FINDERS) {
    for (const match of line.matchAll(pattern)) {
      const from = starts.get(match.index)!;
      const to = starts.get(match.index + match[0].length)!;
      if (spans.some((span) => span.from <= from && to <= span.to)) continue;
      const last = items[to - 1]!.word;
      let first = items[from]!.word;
      while (first > 0 && leans(words[first]!, words[first - 1])) first--;
      spans.push({ name, meaning, from, to, text: words.slice(first, last + 1).map((w) => w.surface).join("") });
    }
  }
  return spans.sort((a, b) => a.from - b.from).map(({ name, text, meaning }) => ({ name, text, meaning }));
}

export function patternList(words: Word[]): HTMLElement | undefined {
  const found = patternsIn(words);
  if (found.length === 0) return undefined;
  const node = element("details", "", "patterns");
  const list = element("ul");
  for (const { name, text, meaning } of found) {
    const row = element("li");
    const pattern = element("span", name, "pattern");
    const example = element("span", text, "pattern-text");
    pattern.lang = example.lang = "ja";
    row.append(pattern, example, element("span", meaning, "meaning"));
    list.append(row);
  }
  node.append(element("summary", `Grammar (${found.length})`), list);
  return node;
}
