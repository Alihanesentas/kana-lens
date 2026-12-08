export type GrammarToken = {
  pos: string;
  pos_detail_1: string;
  basic_form: string;
  conjugated_form: string;
  conjugated_type: string;
};

const AUXILIARIES: Record<string, string> = {
  た: "past or completed (did, has done)",
  ない: "negative (not)",
  ん: "negative (not)",
  ぬ: "negative (not)",
  ます: "polite form",
  です: "polite “is”",
  だ: "plain “is”",
  たい: "want to",
  う: "volitional (let's, will, probably)",
};

const SUFFIX_VERBS: Record<string, string> = {
  れる: "passive or potential (be done, can do)",
  られる: "passive or potential (be done, can do)",
  せる: "causative (make or let someone do)",
  させる: "causative (make or let someone do)",
};

const CONDITIONAL = "conditional (if, when)";

export function grammarNote(token: GrammarToken): string | undefined {
  const { pos, pos_detail_1: detail, basic_form: base, conjugated_form: form } = token;
  if (pos === "助動詞") {
    // たら, だら and なら are forms of た and だ.
    if (form === "仮定形" && (token.conjugated_type === "特殊・タ" || base === "だ")) return CONDITIONAL;
    // In 飲んだ the だ is the past ending, although it is spelled like the copula "is".
    if (token.conjugated_type === "特殊・タ") return AUXILIARIES["た"];
    if (base === "だ" && form === "体言接続") return "“is” before a noun (links a na-adjective)";
    if (base === "だ" && form === "連用形") return "linking form of “is” (and; ではない = is not)";
    return AUXILIARIES[base];
  }
  if (pos === "動詞" && detail === "接尾") return SUFFIX_VERBS[base];
  if (detail === "接続助詞" && (base === "て" || base === "で")) {
    return "te-form: links to what follows (and, -ing, please)";
  }
  // The tokenizer tags 学生で and バスで alike, so both readings are given.
  if (detail === "格助詞" && base === "で") return "particle (at, in, by) or linking “is” (and)";
  if ((pos === "動詞" || pos === "形容詞") && form.startsWith("命令")) {
    return base === "くださる" ? "polite request (please)" : "command (do it)";
  }
  if ((pos === "動詞" || pos === "形容詞") && form === "基本形") {
    return "non-past (present or future)";
  }
  return undefined;
}
