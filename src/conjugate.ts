// The everyday forms of a verb or i-adjective, built from its dictionary form and
// the conjugation type the tokenizer (IPADIC) reports.

export type Form = { label: string; form: string };

const LABELS = ["dictionary", "polite", "negative", "past", "te-form"];

// Last kana of a godan verb → its i-row and a-row kana, and the past ending.
const GODAN: Record<string, [string, string, string]> = {
  う: ["い", "わ", "った"],
  く: ["き", "か", "いた"],
  ぐ: ["ぎ", "が", "いだ"],
  す: ["し", "さ", "した"],
  つ: ["ち", "た", "った"],
  ぬ: ["に", "な", "んだ"],
  ぶ: ["び", "ば", "んだ"],
  む: ["み", "ま", "んだ"],
  る: ["り", "ら", "った"],
};

const named = (forms: string[]): Form[] => forms.map((form, i) => ({ label: LABELS[i]!, form }));
// The te-form is the past form with た/だ turned into て/で.
const teOf = (past: string) => past.slice(0, -1) + (past.endsWith("だ") ? "で" : "て");

// Alone, without a sentence around them, the tokenizer takes these for verbs of another kind (すります for
// する, おっしゃります for おっしゃる).
const ALONE: Record<string, string> = {
  する: "サ変・スル", くる: "カ変・クル", いる: "一段", ゆく: "五段・カ行促音便ユク",
  おっしゃる: "五段・ラ行特殊", 仰る: "五段・ラ行特殊", 問う: "五段・ワ行ウ音便", 請う: "五段・ワ行ウ音便",
};
export const typeAlone = (base: string, given: string): string => ALONE[base] ?? given;

// ある has no negative of its own, whichever way it is written.
export const isAru = (base: string): boolean => /^[あ有在]る$/.test(base);

// With one kanji before it, する takes さ before ない unless the kanji's sound ends in つ or ん: 愛さない, 達しない.
const SA = /^(愛|あい|属|適|課|科|訳|略|託|解|有|擁|辞|服|称)する$/;

function verb(base: string, given: string): string[] | undefined {
  const type = typeAlone(base, given);
  // くれる has a type of its own, 一段・クレル, for its command form only.
  if (type.startsWith("一段")) {
    const stem = base.slice(0, -1);
    return [base, stem + "ます", stem + "ない", stem + "た", stem + "て"];
  }
  if (type.startsWith("サ変")) {
    const noun = base.slice(0, -2);
    // 演ずる borrows its other forms from 演じる.
    const stem = noun + (type.endsWith("ズル") ? "じ" : "し");
    return [base, stem + "ます", (SA.test(base) ? noun + "さ" : stem) + "ない", stem + "た", stem + "て"];
  }
  if (type.startsWith("カ変")) {
    // What comes before stays: やってくる.
    const [before, ki, ko] = type === "カ変・来ル" ? [base.slice(0, -1), "", ""] : [base.slice(0, -2), "き", "こ"];
    return [base, before + ki + "ます", before + ko + "ない", before + ki + "た", before + ki + "て"];
  }
  if (!type.startsWith("五段")) return undefined;

  const stem = base.slice(0, -1);
  // ゆく has no past of its own and is いった as well.
  if (type === "五段・カ行促音便ユク") {
    const past = stem.replace(/ゆ$/, "い") + "った";
    return [base, stem + "きます", stem + "かない", past, teOf(past)];
  }
  const row = GODAN[base.slice(-1)];
  if (!row) return undefined;
  let [i, a, past] = row;
  // 行く is the one く verb with a small-tsu past; 問う and 請う keep their う.
  if (type === "五段・カ行促音便") past = "った";
  if (type === "五段・ワ行ウ音便") past = "うた";
  // Honorific verbs such as くださる take い before ます.
  if (type === "五段・ラ行特殊") i = "い";
  const pastForm = stem + past;
  const negative = isAru(base) ? "ない" : stem + a + "ない";
  return [base, stem + i + "ます", negative, pastForm, teOf(pastForm)];
}

// What the endings of an i-adjective are added to. いい borrows it from よい, also at the end of
// 気持ちいい, which IPADIC says does not change; かわいい is a word of another kind.
function adjectiveStem(base: string, type: string): string {
  const fromYoi = base === "いい" || (base.endsWith("いい") && /イイ$|^不変化型$/.test(type));
  return fromYoi ? base.slice(0, -2) + "よ" : base.slice(0, -1);
}

function adjective(base: string, type: string): string[] | undefined {
  if (!base.endsWith("い")) return undefined;
  const stem = adjectiveStem(base, type);
  return [base, base + "です", stem + "くない", stem + "かった", stem + "くて"];
}

export function conjugate(base: string, type: string, pos: string): Form[] | undefined {
  const forms = pos === "動詞" ? verb(base, type) : pos === "形容詞" ? adjective(base, type) : undefined;
  return forms && named(forms);
}
