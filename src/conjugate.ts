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

// Alone, without a sentence around them, the tokenizer takes these for godan verbs (すります for する).
const ALONE: Record<string, string> = { する: "サ変・スル", くる: "カ変・クル", いる: "一段" };

function verb(base: string, given: string): string[] | undefined {
  const type = ALONE[base] ?? given;
  // くれる has a type of its own, 一段・クレル, for its command form only.
  if (type.startsWith("一段")) {
    const stem = base.slice(0, -1);
    return [base, stem + "ます", stem + "ない", stem + "た", stem + "て"];
  }
  if (type.startsWith("サ変")) {
    const stem = base.slice(0, -2);
    return [base, stem + "します", stem + "しない", stem + "した", stem + "して"];
  }
  if (type === "カ変・来ル") return [base, "来ます", "来ない", "来た", "来て"];
  if (type === "カ変・クル") return [base, "きます", "こない", "きた", "きて"];
  if (!type.startsWith("五段")) return undefined;

  const stem = base.slice(0, -1);
  const row = GODAN[base.slice(-1)];
  if (!row) return undefined;
  let [i, a, past] = row;
  // 行く is the one く verb with a small-tsu past; 問う and 請う keep their う.
  if (type === "五段・カ行促音便") past = "った";
  if (type === "五段・ワ行ウ音便") past = "うた";
  // Honorific verbs such as くださる take い before ます.
  if (type === "五段・ラ行特殊") i = "い";
  const pastForm = stem + past;
  const negative = base === "ある" ? "ない" : stem + a + "ない";
  return [base, stem + i + "ます", negative, pastForm, teOf(pastForm)];
}

function adjective(base: string): string[] | undefined {
  if (!base.endsWith("い")) return undefined;
  // いい borrows its other forms from よい.
  const stem = base === "いい" ? "よ" : base.slice(0, -1);
  return [base, base + "です", stem + "くない", stem + "かった", stem + "くて"];
}

export function conjugate(base: string, type: string, pos: string): Form[] | undefined {
  const forms = pos === "動詞" ? verb(base, type) : pos === "形容詞" ? adjective(base) : undefined;
  return forms && named(forms);
}
