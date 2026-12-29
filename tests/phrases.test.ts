import { describe, expect, test } from "vitest";
import { phrases } from "../src/phrases";
import type { Word } from "../src/words";

const w = (surface: string, pos: string, detail = "*", base = surface): Word => ({
  surface,
  base,
  reading: surface,
  romaji: surface,
  pos,
  detail,
});

const shown = (words: Word[]) => phrases(words).map((p) => [p.text, p.role ?? ""]);

describe("grouping a sentence into phrases", () => {
  test("joins particles and endings to the word before and names each role", () => {
    const words = [
      w("私", "名詞", "代名詞"),
      w("は", "助詞", "係助詞"),
      w("猫", "名詞", "一般"),
      w("が", "助詞", "格助詞"),
      w("魚", "名詞", "一般"),
      w("を", "助詞", "格助詞"),
      w("食べ", "動詞", "自立", "食べる"),
      w("まし", "助動詞", "*", "ます"),
      w("た", "助動詞", "*", "た"),
    ];
    expect(shown(words)).toEqual([
      ["私は", "topic"],
      ["猫が", "subject"],
      ["魚を", "object"],
      ["食べました", "predicate"],
    ]);
  });

  test("keeps compound nouns, suffixes and helper verbs together", () => {
    const words = [
      w("説明", "名詞", "サ変接続"),
      w("書", "名詞", "接尾"),
      w("を", "助詞", "格助詞"),
      w("読ん", "動詞", "自立", "読む"),
      w("で", "助詞", "接続助詞"),
      w("いる", "動詞", "非自立"),
    ];
    expect(shown(words)).toEqual([
      ["説明書を", "object"],
      ["読んでいる", "predicate"],
    ]);
  });

  test("names places, times, directions and owners", () => {
    const words = [
      w("東京", "名詞", "固有名詞"),
      w("で", "助詞", "格助詞"),
      w("友達", "名詞", "一般"),
      w("と", "助詞", "格助詞"),
      w("学校", "名詞", "一般"),
      w("へ", "助詞", "格助詞"),
      w("私", "名詞", "代名詞"),
      w("の", "助詞", "連体化"),
      w("本", "名詞", "一般"),
      w("に", "助詞", "格助詞"),
    ];
    expect(shown(words)).toEqual([
      ["東京で", "place or means"],
      ["友達と", "with"],
      ["学校へ", "direction"],
      ["私の", "owner (of)"],
      ["本に", "target, time or place"],
    ]);
  });

  test("names adverbs, pre-noun words and conjunctions", () => {
    const words = [w("でも", "接続詞"), w("とても", "副詞", "一般"), w("この", "連体詞"), w("部屋", "名詞", "一般")];
    expect(shown(words)).toEqual([
      ["でも", "conjunction"],
      ["とても", "adverb"],
      ["この", "modifier"],
      ["部屋", ""],
    ]);
  });

  test("ends with a noun and です as the predicate", () => {
    const words = [w("学生", "名詞", "一般"), w("です", "助動詞")];
    expect(shown(words)).toEqual([["学生です", "predicate"]]);
  });

  test("joins a prefix to the word after it", () => {
    expect(shown([w("お", "接頭詞", "名詞接続"), w("茶", "名詞", "一般"), w("を", "助詞", "格助詞")])).toEqual([["お茶を", "object"]]);
  });

  test("names に after a verb as a purpose", () => {
    const words = [w("見", "動詞", "自立", "見る"), w("に", "助詞", "格助詞"), w("行く", "動詞", "自立")];
    expect(shown(words)).toEqual([["見に", "purpose (to)"], ["行く", "predicate"]]);
  });

  test("joins する to the noun it makes into a verb", () => {
    const words = [w("勉強", "名詞", "サ変接続"), w("し", "動詞", "自立", "する"), w("ます", "助動詞")];
    expect(shown(words)).toEqual([["勉強します", "predicate"]]);
  });

  test("names a verb right before a noun as describing it", () => {
    const words = [w("作っ", "動詞", "自立", "作る"), w("た", "助動詞"), w("ケーキ", "名詞", "一般"), w("は", "助詞", "係助詞")];
    expect(shown(words)).toEqual([["作った", "describes the next word"], ["ケーキは", "topic"]]);
  });

  test("names a time word standing alone", () => {
    expect(shown([w("明日", "名詞", "副詞可能"), w("行く", "動詞", "自立")])).toEqual([["明日", "time"], ["行く", "predicate"]]);
  });

  test("joins the nominalizer の to the verb before it", () => {
    const words = [w("食べる", "動詞", "自立"), w("の", "名詞", "非自立"), w("が", "助詞", "格助詞")];
    expect(shown(words)).toEqual([["食べるのが", "subject"]]);
  });

  // A scan can cut a sign after 第, and typing stops after お for a moment.
  test("keeps a prefix with nothing after it as a phrase of its own", () => {
    expect(shown([w("第", "接頭詞", "数接続")])).toEqual([["第", "prefix"]]);
    expect(shown([w("猫", "名詞", "一般"), w("が", "助詞", "格助詞"), w("お", "接頭詞", "名詞接続")])).toEqual([
      ["猫が", "subject"],
      ["お", "prefix"],
    ]);
  });
});

test("時間 after what is done in it belongs to the same noun, but not after when it is", () => {
  const time = w("時間", "名詞", "副詞可能");
  const is = w("は", "助詞", "係助詞");
  expect(shown([w("営業", "名詞", "サ変接続"), time, is]).map(([text]) => text)).toEqual(["営業時間は"]);
  expect(shown([w("昨日", "名詞", "副詞可能"), time, is]).map(([text]) => text)).toEqual(["昨日", "時間は"]);
});
