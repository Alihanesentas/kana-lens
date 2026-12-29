import { endsSentence, isCut } from "./marks";
import type { Word } from "./words";

// A content word with the particles and endings that follow it (a bunsetsu),
// and the role the last particle gives it in the sentence.
export type Phrase = { text: string; role?: string; words: number[] };

const ROLES: Record<string, string> = {
  が: "subject",
  は: "topic",
  を: "object",
  に: "target, time or place",
  で: "place or means",
  へ: "direction",
  と: "with",
  から: "from",
  まで: "until",
  も: "also",
  や: "and",
};

const ALONE: Record<string, string> = { 副詞: "adverb", 連体詞: "modifier", 接続詞: "conjunction", 感動詞: "interjection" };

// Words that never start a phrase of their own.
function follows(word: Word): boolean {
  if (word.pos === "助詞" || word.pos === "助動詞") return true;
  return ["接尾", "非自立"].includes(word.detail ?? "") && ["名詞", "動詞", "形容詞"].includes(word.pos);
}

// 東京 + 駅 is one noun, but a time word such as 明日 stands alone; 勉強 + する is one verb.
const compounds = (last: Word, next: Word) =>
  (last.pos === "名詞" && next.pos === "名詞" && last.detail !== "副詞可能" && next.detail !== "副詞可能") ||
  // 営業時間 is one as well, though 時間 alone can say when.
  (last.detail === "サ変接続" && ((next.pos === "動詞" && next.base === "する") || next.surface === "時間"));

function roleOf(words: Word[]): string | undefined {
  const particles = words.filter((w) => w.pos === "助詞" && w.detail !== "終助詞" && w.detail !== "接続助詞");
  const last = particles.at(-1);
  if (last?.base === "の" && last.detail === "連体化") return "owner (of)";
  // 見に行く: に after a verb is what one goes or comes to do.
  if (last?.base === "に" && words[0]!.pos === "動詞") return "purpose (to)";
  if (last && ROLES[last.base]) return ROLES[last.base];
  const head = words.find((w) => w.pos !== "接頭詞");
  // A prefix the text ends on has no word to attach to.
  if (!head) return "prefix";
  if (head.pos === "動詞" || head.pos === "形容詞") return "predicate";
  // A noun with だ or です is what the sentence says the subject is.
  if (words.some((w) => w.pos === "助動詞")) return "predicate";
  if (head.detail === "副詞可能") return "time";
  return ALONE[head.pos];
}

// A verb or adjective that ends right before a noun describes that noun (母が作ったケーキ).
const describes = (phrase: Phrase, members: Word[], next?: Word) =>
  phrase.role === "predicate" && next?.pos === "名詞" && members.at(-1)!.pos !== "助詞" && !isCut(members.at(-1)!);

export function phrases(words: Word[]): Phrase[] {
  const groups: number[][] = [];
  words.forEach((word, i) => {
    const group = groups.at(-1);
    const last = group && words[group.at(-1)!]!;
    const joins = last && !endsSentence(last) && (follows(word) || (!last.mark && (last.pos === "接頭詞" || compounds(last, word))));
    if (group && joins) group.push(i);
    else groups.push([i]);
  });
  return groups.map((group) => {
    const members = group.map((i) => words[i]!);
    const phrase: Phrase = { text: members.map((w) => w.surface).join(""), words: group };
    const role = roleOf(members);
    if (role) phrase.role = role;
    if (describes(phrase, members, words[group.at(-1)! + 1])) phrase.role = "describes the next word";
    return phrase;
  });
}
