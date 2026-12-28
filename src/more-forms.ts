// The forms of a verb or adjective beyond the everyday ones, folded away on its card.
import { conjugate, isAru, typeAlone, type Form } from "./conjugate";
import type { Entry } from "./dictionary";
import { element } from "./dom";
import type { Word } from "./words";

// Last kana of a godan verb → its a-, e- and o-row kana.
const ROWS: Record<string, [string, string, string]> = {
  う: ["わ", "え", "お"],
  く: ["か", "け", "こ"],
  ぐ: ["が", "げ", "ご"],
  す: ["さ", "せ", "そ"],
  つ: ["た", "て", "と"],
  ぬ: ["な", "ね", "の"],
  ぶ: ["ば", "べ", "ぼ"],
  む: ["ま", "め", "も"],
  る: ["ら", "れ", "ろ"],
};

// What is said on purpose (can, let's, a command) is not said of these.
const NOT_WILLED = ["分かる", "わかる", "できる", "出来る", "要る"];
const ABLE = /^to be (able|seen|heard)|^can\b/;

type Willed = { can?: string; lets: string; passive: string; make: string; command: string };

// The verb with ば, and the forms one does on purpose.
function changing(base: string, type: string): { when: string; willed: Willed } | undefined {
  const stem = base.slice(0, -1);
  if (type.startsWith("一段")) {
    const command = base === "くれる" ? "くれ" : stem + "ろ";
    return { when: stem + "れば", willed: { can: stem + "られる", lets: stem + "よう", passive: stem + "られる", make: stem + "させる", command } };
  }
  if (type.startsWith("サ変")) {
    const noun = base.slice(0, -2);
    // 愛する and 達する say "can" in ways of their own.
    const can = type === "サ変・スル" ? noun + "できる" : undefined;
    return { when: noun + "すれば", willed: { can, lets: noun + "しよう", passive: noun + "される", make: noun + "させる", command: noun + "しろ" } };
  }
  if (type.startsWith("カ変")) {
    const ko = base === "くる" ? "こ" : "来";
    return { when: stem + "れば", willed: { can: ko + "られる", lets: ko + "よう", passive: ko + "られる", make: ko + "させる", command: ko + "い" } };
  }
  const row = ROWS[base.slice(-1)];
  if (!row || !type.startsWith("五段")) return undefined;
  const [a, e, o] = row;
  // くださる and the like ask with い: ください.
  const command = stem + (type === "五段・ラ行特殊" ? "い" : e);
  return { when: stem + e + "ば", willed: { can: stem + e + "る", lets: stem + o + "う", passive: stem + a + "れる", make: stem + a + "せる", command } };
}

// Alone, する and くる reach us tagged as godan verbs, and くれる as a kind of its own.
function typeOf(base: string, type: string): string | undefined {
  if (base === "する") return "サ変・スル";
  if (base === "くる") return "カ変・クル";
  if (type.startsWith("一段")) return "一段";
  // いる in kana is to be or to need, which change differently. ずる verbs are written language.
  if ((base === "いる" && type.startsWith("五段")) || type.endsWith("ズル")) return undefined;
  return typeAlone(base, type);
}

function verb(base: string, given: string, meaning: string): [string, string | undefined][] | undefined {
  // やってくる changes as くる does, after やって.
  const before = given.startsWith("カ変") ? base.slice(0, -2) : "";
  if (before) return verb(base.slice(-2), given, meaning)?.map(([label, form]) => [label, form && before + form]);
  const type = typeOf(base, given);
  const everyday = type && conjugate(base, type, "動詞")?.map((f) => f.form);
  const rest = type && changing(base, type);
  if (!everyday || !rest) return undefined;
  const [, polite, negative, past, te] = everyday as [string, string, string, string, string];
  const stem = polite.slice(0, -2);
  const { when, willed } = rest;
  // A verb the dictionary does not list is most often a "can" form already: 書ける.
  const able = !meaning || ABLE.test(meaning) || isAru(base) || NOT_WILLED.includes(base);
  const on = (form?: string) => (able ? undefined : form);
  return [
    ["polite negative", stem + "ません"],
    ["polite past", stem + "ました"],
    ["past negative", negative.slice(0, -1) + "かった"],
    ["want to", on(stem + "たい")],
    ["be doing", isAru(base) ? undefined : te + "いる"],
    ["please do", on(te + "ください")],
    ["let’s", on(willed.lets)],
    ["can", on(willed.can)],
    ["if, when", past + "ら"],
    ["if", when],
    ["passive", on(willed.passive)],
    ["make or let do", on(willed.make)],
    ["command", on(willed.command)],
    ["do not", on(base + "な")],
  ];
}

// よい on its own or as the end of a longer word, but not つよい or きよい, which only sound like it.
const YOI = /^(気持ち|心地|ここち|格好|かっこ|仲)?[よ良]い$/;

function adjective(base: string, type: string): [string, string | undefined][] | undefined {
  if (!base.endsWith("い")) return undefined;
  // いい borrows its forms from よい, also at the end of 気持ちいい, which IPADIC says does not change.
  const fromYoi = base === "いい" || (base.endsWith("いい") && type === "不変化型");
  const stem = fromYoi ? base.slice(0, -2) + "よ" : base.slice(0, -1);
  const nai = base === "ない" || base === "無い";
  // よい and ない take さ before そう and すぎる; only ない does so for both.
  // かわいそう is a word of its own: pitiful.
  const looks = ["かわい", "可愛"].includes(stem) ? undefined : stem + (fromYoi || YOI.test(base) || nai ? "さそう" : "そう");
  const too = stem + (nai ? "さすぎる" : "すぎる");
  return [
    ["polite negative", stem + "くないです"],
    ["polite past", stem + "かったです"],
    ["past negative", stem + "くなかった"],
    ["adverb", stem + "く"],
    ["if, when", stem + "かったら"],
    ["if", stem + "ければ"],
    ["looks", looks],
    ["too", too],
    ["noun", stem + "さ"],
  ];
}

export function moreFormsOf(base: string, type: string, pos: string, meaning: string): Form[] | undefined {
  const forms = pos === "動詞" ? verb(base, type, meaning) : pos === "形容詞" ? adjective(base, type) : undefined;
  return forms?.flatMap(([label, form]) => (form ? [{ label, form }] : []));
}

export function moreForms(word: Word, entries: Entry[]): HTMLElement | undefined {
  const forms = word.conjugation && moreFormsOf(word.base, word.conjugation, word.pos, entries[0]?.meanings[0] ?? "");
  if (!forms) return undefined;
  const node = element("details", "", "more-forms");
  // The card around it closes when it is clicked.
  node.addEventListener("click", (event) => event.stopPropagation());
  const table = element("table");
  const body = element("tbody");
  for (const { label, form } of forms) {
    const row = element("tr");
    const value = element("td", form);
    value.lang = "ja";
    row.append(element("th", label), value);
    body.append(row);
  }
  table.append(body);
  node.append(element("summary", "More forms"), table);
  return node;
}
