import { describe, expect, test } from "vitest";
import { wordClasses } from "../src/word-class";
import type { Word } from "../src/words";

const w = (surface: string, pos: string, detail = "*", base = surface): Word => ({
  surface,
  base,
  reading: surface,
  romaji: surface,
  pos,
  detail,
});

describe("naming the class of a word", () => {
  test.each([
    [w("猫", "名詞", "一般"), "noun"],
    [w("東京", "名詞", "固有名詞"), "proper noun"],
    [w("私", "名詞", "代名詞"), "pronoun"],
    [w("三", "名詞", "数"), "number"],
    [w("静か", "名詞", "形容動詞語幹"), "na-adjective"],
    [w("の", "名詞", "非自立"), "nominalizer"],
    [w("こと", "名詞", "非自立"), "nominalizer"],
    [w("食べる", "動詞", "自立"), "verb"],
    [w("高い", "形容詞", "自立"), "i-adjective"],
    [w("とても", "副詞", "一般"), "adverb"],
    [w("この", "連体詞"), "pre-noun adjective"],
    [w("でも", "接続詞"), "conjunction"],
    [w("はい", "感動詞"), "interjection"],
    [w("お", "接頭詞", "名詞接続"), "prefix"],
    [w("ます", "助動詞"), "auxiliary verb"],
  ])("%o is a %s", (word, expected) => {
    expect(wordClasses([word])).toEqual([expected]);
  });

  test.each([
    ["が", "格助詞", "particle · subject marker"],
    ["は", "係助詞", "particle · topic marker"],
    ["を", "格助詞", "particle · object marker"],
    ["の", "連体化", "particle · possessive (of)"],
    ["に", "格助詞", "particle · target, time or place"],
    ["か", "副助詞／並立助詞／終助詞", "particle · question"],
    ["ね", "終助詞", "sentence-ending particle"],
    ["けど", "接続助詞", "conjunctive particle"],
  ])("%s is a %s", (surface, detail, expected) => {
    expect(wordClasses([w(surface, "助詞", detail)])).toEqual([expected]);
  });
});

describe("naming the role of a word in the sentence", () => {
  test("a noun before が is the subject, before を the object, before は the topic", () => {
    const words = [
      w("私", "名詞", "代名詞"),
      w("は", "助詞", "係助詞"),
      w("猫", "名詞", "一般"),
      w("が", "助詞", "格助詞"),
      w("魚", "名詞", "一般"),
      w("を", "助詞", "格助詞"),
      w("見る", "動詞", "自立"),
    ];
    expect(wordClasses(words)).toEqual([
      "pronoun · topic",
      "particle · topic marker",
      "noun · subject",
      "particle · subject marker",
      "noun · object",
      "particle · object marker",
      "verb",
    ]);
  });

  test("a verb before を keeps no role", () => {
    expect(wordClasses([w("見る", "動詞", "自立"), w("を", "助詞", "格助詞")])[0]).toBe("verb");
  });
});
