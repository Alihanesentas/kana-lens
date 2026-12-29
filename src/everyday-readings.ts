// The word splitter gives each word one reading, and for some everyday words it is one hardly anyone
// says: イデグチ for 出口, ニッポン for 日本, なに in 何ですか.
import type kuromoji from "kuromoji";
import { readingInContext } from "./readings-in-context";

type Token = kuromoji.IpadicFeatures;

const READINGS: Record<string, string> = {
  日本: "ニホン", 日本人: "ニホンジン", 日本一: "ニホンイチ", 東日本: "ヒガシニホン", 出口: "デグチ", 入り口: "イリグチ", 大勢: "オオゼイ", 明後日: "アサッテ", 他: "ホカ",
  この間: "コノアイダ", その間: "ソノアイダ", 何時: "ナンジ", 上下: "ジョウゲ", 一目: "ヒトメ", 行き先: "イキサキ", 通帳: "ツウチョウ", お手数: "オテスウ",
  出張所: "シュッチョウジョ", 金: "カネ", 木綿: "モメン", 細工: "サイク", 火傷: "ヤケド", 鉄製: "テッセイ", 図形: "ズケイ", 高音: "コウオン", 正義: "セイギ",
  白鳥: "ハクチョウ", 金星: "キンセイ", 山道: "ヤマミチ", 川原: "カワラ", 河原: "カワラ", 荒野: "コウヤ", 木の実: "キノミ", 小枝: "コエダ", 鶏肉: "トリニク", 茄子: "ナス",
  琴: "コト", 柵: "サク", 隙: "スキ", 端: "ハシ", 雨: "アメ", 獣: "ケモノ", 面子: "メンツ", 大文字: "オオモジ", 中高: "チュウコウ", 降伏: "コウフク", 骨髄: "コツズイ", 疫病: "エキビョウ",
  一途: "イチズ", 軽々: "カルガル", 凸凹: "デコボコ", 和英: "ワエイ", 温い: "ヌルイ", 過ぎる: "スギル", 割る: "ワル", 放す: "ハナス", 破れる: "ヤブレル", 被る: "カブル",
  蒸す: "ムス",
};

// 何 is なん before the sounds t, d and n, as in 何ですか and 何の, but 何に asks with なに.
const NAN_BEFORE = /^(?!ニ)[タテトダデドナノ]/;
// Counted with 何, whose sound the splitter does not know.
const NAN_WITH: Record<string, string> = { 曜日: "ヨウビ", 月: "ガツ" };
// Counters whose start changes after 何, as it does in さんぼん and よんぷん. 何階 is said both ways.
const AFTER_NAN: Record<string, string> = { 本: "ボン", 杯: "バイ", 匹: "ビキ", 百: "ビャク", 千: "ゼン", 分: "プン" };
// Counters the splitter reads ナニ before.
const COUNTED = /^(名|種類)$/;
// 何分 is one word to the splitter: how many minutes, unless it begs a favour (何分よろしく, 何分にも).
const PLEASE = /^(よろしく|宜しく|にも)/;
// Words that are read their own way only after these.
const AFTER: Record<string, [RegExp, string]> = {
  間: [/^の$/, "アイダ"],
  辺: [/^[こそあど]の$/, "ヘン"],
  色: [/^何$/, "イロ"],
  週: [/^先々$/, "シュウ"],
  月: [/^先々$/, "ゲツ"],
};

// What somebody suffers or is given, which 被る is こうむる with.
const RECEIVED = /(害|損失|損|不利益|影響|打撃|痛手|迷惑|恩恵|恩|傷)$/;

// 中 is じゅう when it means all through or all over: 一日中, 日本中.
const ALL_THROUGH = /^(今日|明日|今週|今月|今年|年|世界|日本|国|町|街|村|家|部屋|体|身体|学校)$/;
const HALF_DAY = /^午[前後]$/;
// Only after 一: 一日中 is all day, but 三日中 is within three days and 日中 the daytime.
const ALL_OF_ONE = /(^|[^十])一[日晩]$/;

// What a word means only when it is read this way.
const MEANS: Record<string, string> = { ジュップン: "10 minutes", ヒトケ: "sign of people about" };

// The days of the week by their first kanji, as signs give them: 12月24日(木), 月〜金, 土・日・祝.
const WEEKDAYS: Record<string, string> = { 月: "ゲツ", 火: "カ", 水: "スイ", 木: "モク", 金: "キン", 土: "ド", 日: "ニチ", 祝: "シュク" };
const BETWEEN_DAYS = /^[・〜～~\-‐–ー－、,/／]$/;

// Alone 月 is the moon and 水 water, so another day has to stand beside it, or a date or 毎週 before its brackets.
function isWeekday(tokens: Token[], i: number): boolean {
  const at = (place: number) => tokens[place]?.surface_form ?? "";
  const beside = [-1, 1].some((step) => BETWEEN_DAYS.test(at(i + step)) && at(i + 2 * step) in WEEKDAYS);
  return beside || (/^[(（]$/.test(at(i - 1)) && /^[)）]$/.test(at(i + 1)) && /([\d０-９日]|毎週)$/.test(at(i - 2)));
}

function readingOf(tokens: Token[], i: number): string | undefined {
  const token = tokens[i]!;
  const [before, after] = [tokens[i - 1], tokens[i + 1]];
  const { surface_form: surface, pos } = token;
  if (surface === "何" && after) {
    const next = after.surface_form;
    if (NAN_BEFORE.test(after.reading ?? "") || NAN_WITH[next] || AFTER_NAN[next] || COUNTED.test(next)) return "ナン";
  }
  if (before?.surface_form === "何" && (NAN_WITH[surface] ?? AFTER_NAN[surface])) return NAN_WITH[surface] ?? AFTER_NAN[surface];
  if (surface === "何分" && !PLEASE.test((after?.surface_form ?? "") + (tokens[i + 2]?.surface_form ?? ""))) return "ナンプン";
  if (surface === "中" && before) {
    const led = (tokens[i - 2]?.surface_form ?? "") + before.surface_form;
    if (ALL_OF_ONE.test(led) || ALL_THROUGH.test(before.surface_form)) return "ジュウ";
    if (HALF_DAY.test(before.surface_form)) return "チュウ";
  }
  if (surface in WEEKDAYS && isWeekday(tokens, i)) return WEEKDAYS[surface];
  const own = AFTER[surface];
  if (own && before && own[0].test(before.surface_form)) return own[1];
  if (surface === "他" && pos === "接頭詞") return undefined;
  // The week before last, not the distant future.
  if (surface === "先々" && /^[週月]$/.test(after?.surface_form ?? "")) return "センセン";
  // 食事の後, 食べた後 and この後 are said with あと; 5年後 and その後 keep ゴ.
  if (surface === "後" && token.reading === "ノチ" && /^([のただ]|この|あの)$/.test(before?.surface_form ?? "")) return "アト";
  // 被る is to wear, in all its forms, but damage and favours are received: 損害を被る is こうむる.
  if (token.basic_form === "被る") {
    const received = before?.surface_form === "を" && RECEIVED.test(tokens[i - 2]?.surface_form ?? "");
    return token.reading?.replace(/^(コウム|カブ)/, received ? "コウム" : "カブ");
  }
  // 預け and 授け keep the ヅ of old spelling.
  if (/^[預授]け/.test(surface)) return token.reading?.replace("ヅ", "ズ");
  return READINGS[surface];
}

export const everydayReadings = <T extends Token>(tokens: T[]): T[] =>
  tokens.map((token, i) => {
    const reading = readingInContext(tokens, i) ?? readingOf(tokens, i);
    return reading ? { ...token, reading, pronunciation: reading, ...(MEANS[reading] && { meaning: MEANS[reading] }) } : token;
  });

// The splitter takes 来られる for 来たる and れる (きたられる); it is 来る and られる, as in 来られない.
export const comeForms = <T extends Token>(tokens: T[]): T[] =>
  tokens.map((token, i) => {
    if (token.surface_form === "来ら" && tokens[i + 1]?.basic_form === "れる") {
      return { ...token, surface_form: "来", conjugated_type: "カ変・来ル", reading: "コ", pronunciation: "コ" };
    }
    if (token.basic_form === "れる" && tokens[i - 1]?.surface_form === "来ら") {
      const reading = `ラ${token.reading}`;
      return { ...token, surface_form: `ら${token.surface_form}`, basic_form: "られる", reading, pronunciation: reading };
    }
    return token;
  });
