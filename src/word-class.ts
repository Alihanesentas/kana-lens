import type { Word } from "./words";

// Parts of speech as the tokenizer (IPADIC) names them.
const CLASSES: Record<string, string> = {
  動詞: "verb",
  形容詞: "i-adjective",
  副詞: "adverb",
  連体詞: "pre-noun adjective",
  接続詞: "conjunction",
  感動詞: "interjection",
  接頭詞: "prefix",
  助動詞: "auxiliary verb",
};

const NOUNS: Record<string, string> = {
  固有名詞: "proper noun",
  代名詞: "pronoun",
  数: "number",
  形容動詞語幹: "na-adjective",
};

const PARTICLES: Record<string, string> = {
  が: "subject marker",
  は: "topic marker",
  を: "object marker",
  の: "possessive (of)",
  に: "target, time or place",
  で: "place or means",
  へ: "direction (to)",
  と: "with, and, or a quote",
  も: "also",
  から: "from, because",
  まで: "until, up to",
  や: "and (in a list)",
  か: "question",
};

// The particle after a noun tells its role in the sentence.
const ROLES: Record<string, string> = { が: "subject", は: "topic", を: "object" };

function particle(word: Word): string {
  const meaning = PARTICLES[word.base];
  if (meaning && !(word.detail === "終助詞" && word.base !== "か")) return `particle · ${meaning}`;
  if (word.detail === "終助詞") return "sentence-ending particle";
  if (word.detail === "接続助詞") return "conjunctive particle";
  return "particle";
}

function wordClass(word: Word): string {
  if (word.pos === "助詞") return particle(word);
  if (word.pos === "名詞" && word.detail === "非自立") {
    // の and こと turn a verb into a noun (食べるのを見た: saw the eating).
    return ["の", "こと"].includes(word.base) ? "nominalizer" : "dependent noun";
  }
  if (word.pos === "名詞") return NOUNS[word.detail ?? ""] ?? "noun";
  return CLASSES[word.pos] ?? word.pos;
}

export function wordClasses(words: Word[]): string[] {
  return words.map((word, i) => {
    const name = wordClass(word);
    const next = words[i + 1];
    const role = word.pos === "名詞" && next?.pos === "助詞" ? ROLES[next.base] : undefined;
    return role ? `${name} · ${role}` : name;
  });
}
