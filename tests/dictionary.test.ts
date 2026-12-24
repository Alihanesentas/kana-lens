import { describe, expect, test } from "vitest";
import { createDictionary, type Entry } from "../src/dictionary";

const entry = (kanji: string[], kana: string[], ...meanings: string[]): Entry => ({
  kanji,
  kana,
  meanings,
});

const cloud = entry(["雲"], ["くも"], "cloud");
const spider = entry(["蜘蛛"], ["くも"], "spider");
const stageLeft = entry(["上手"], ["かみて"], "right side of the stage");
const skilful = entry(["上手"], ["じょうず"], "skilful");
const go = entry(["行く"], ["いく"], "to go");
const coffee = entry([], ["コーヒー"], "coffee");

const lookup = createDictionary([cloud, spider, stageLeft, skilful, go, coffee]);
const word = (surface: string, reading: string, base = surface) => ({
  surface,
  base,
  reading,
  romaji: "",
  pos: "名詞",
});

describe("looking up a word", () => {
  test("returns nothing for a word that is not in the dictionary", () => {
    expect(lookup(word("猫", "ネコ"))).toEqual([]);
  });

  test("finds a word by its kanji spelling", () => {
    expect(lookup(word("雲", "クモ"))).toEqual([cloud]);
  });

  test("returns every meaning of a kana spelling", () => {
    expect(lookup(word("くも", "クモ"))).toEqual([cloud, spider]);
  });

  test("puts the entry matching the reading first", () => {
    expect(lookup(word("上手", "ジョウズ"))).toEqual([skilful, stageLeft]);
  });

  test("uses the dictionary form of a conjugated verb", () => {
    expect(lookup(word("行った", "イッタ", "行く"))).toEqual([go]);
  });

  test("finds a katakana word", () => {
    expect(lookup(word("コーヒー", "コーヒー"))).toEqual([coffee]);
  });

  test("falls back to the written form when the dictionary form is missing", () => {
    expect(lookup(word("雲", "クモ", "unknown"))).toEqual([cloud]);
  });
});

describe("looking up particles and auxiliaries", () => {
  const feather = entry(["羽"], ["は"], "feather");
  const topic = { ...entry([], ["は"], "topic marker", "tooth"), particle: ["topic marker"] };
  const polite = { ...entry([], ["ます"], "politeness"), auxiliary: ["politeness"] };
  const measure = entry(["升"], ["ます"], "measure");
  const find = createDictionary([feather, topic, polite, measure]);

  test("gives a particle only its particle meanings", () => {
    const found = find({ ...word("は", "ハ"), pos: "助詞" });
    expect(found.map((e) => e.meanings)).toEqual([["topic marker"]]);
  });

  test("gives an auxiliary only its auxiliary meanings", () => {
    const found = find({ ...word("まし", "マシ", "ます"), pos: "助動詞" });
    expect(found.map((e) => e.meanings)).toEqual([["politeness"]]);
  });

  test("returns nothing rather than an unrelated noun", () => {
    expect(find({ ...word("羽", "ハ"), pos: "助詞" })).toEqual([]);
  });
});

describe("telling words written alike apart", () => {
  test("goes by the reading of a conjugated form", () => {
    const descend = entry(["下る", "降る"], ["くだる"], "to descend");
    const fall = entry(["降る"], ["ふる"], "to fall");
    const find = createDictionary([descend, fall]);
    expect(find({ ...word("降って", "フッテ", "降る"), pos: "動詞" })).toEqual([fall, descend]);
    expect(find({ ...word("降って", "クダッテ", "降る"), pos: "動詞" })).toEqual([descend, fall]);
  });

  test("takes the noun that can say when for a word that does", () => {
    const facility = { ...entry(["機能"], ["きのう"], "facility"), pos: ["n"] };
    const yesterday = { ...entry(["昨日"], ["きのう"], "yesterday"), pos: ["n", "adv"] };
    const find = createDictionary([facility, yesterday]);
    expect(find({ ...word("きのう", "キノウ"), detail: "副詞可能" })[0]).toBe(yesterday);
    expect(find({ ...word("きのう", "キノウ"), detail: "一般" })[0]).toBe(facility);
  });

  test("puts first what a particle means where it stands", () => {
    const particle = (kana: string, ...meanings: string[]) => ({ ...entry([], [kana], ...meanings), particle: meanings });
    const find = createDictionary([
      particle("と", "if; when", "and; as well as"),
      particle("が", "indicates the subject", "indicates possession", "but; however"),
      particle("から", "from; since", "through", "because; as"),
    ]);
    const first = (kana: string, detail: string) => find({ ...word(kana, kana), pos: "助詞", detail })[0]!.meanings[0];
    expect(first("と", "格助詞")).toBe("and; as well as");
    expect(first("と", "接続助詞")).toBe("if; when");
    expect(first("が", "格助詞")).toBe("indicates the subject");
    expect(first("が", "接続助詞")).toBe("but; however");
    expect(first("から", "接続助詞")).toBe("because; as");
  });
});

describe("looking up a word written in kana", () => {
  const nine = { ...entry(["九"], ["きゅう", "この"], "nine"), rare: ["この"], pos: ["num"] };
  const this_ = { ...entry(["此の"], ["この"], "this"), inKana: "always" as const, pos: ["adj-pn"] };
  const greed = { ...entry(["欲"], ["よく"], "greed"), pos: ["n"] };
  const well = { ...entry(["良く"], ["よく"], "well"), inKana: "mostly" as const, pos: ["adv"] };
  const shoot = { ...entry(["射る"], ["いる"], "to shoot"), pos: ["v1", "vt"] };
  const need = { ...entry(["要る"], ["いる"], "to need"), inKana: "mostly" as const, pos: ["v5r"] };
  const be = { ...entry(["居る"], ["いる"], "to be"), inKana: "mostly" as const, pos: ["v1", "vi"] };
  const yes = { ...entry([], ["はい"], "yes"), pos: ["int"] };
  const ash = { ...entry(["灰"], ["はい"], "ash"), pos: ["n"] };
  const person = { ...entry(["者"], ["もの"], "person"), pos: ["n"] };
  const thing = { ...entry(["物"], ["もの"], "thing"), inKana: "sometimes" as const, pos: ["n"] };
  const cat = { ...entry(["猫"], ["ねこ"], "cat"), pos: ["n"] };
  const find = createDictionary([nine, this_, greed, well, shoot, need, be, ash, yes, person, thing, cat]);
  const first = (surface: string, reading: string, pos: string, conjugation?: string) => find({ ...word(surface, reading), pos, conjugation })[0]!.meanings[0];

  test("puts the word that is mostly written so first", () => {
    expect(first("この", "コノ", "連体詞")).toBe("this");
    expect(first("よく", "ヨク", "副詞")).toBe("well");
    expect(first("はい", "ハイ", "感動詞")).toBe("yes");
    expect(first("もの", "モノ", "名詞")).toBe("thing");
  });

  test("tells two of them apart by how they conjugate", () => {
    expect(first("いる", "イル", "動詞", "一段")).toBe("to be");
    expect(first("いる", "イル", "動詞", "五段・ラ行")).toBe("to need");
  });

  test("takes a word with many meanings before a narrow one, and the one written with common kanji", () => {
    const take = { ...entry(["取る"], ["とる"], "to take", "to remove", "to hold", "to steal"), pos: ["v5r"] };
    const eat = { ...entry(["摂る"], ["とる"], "to have for lunch"), inKana: "mostly" as const, pos: ["v5r"] };
    const candy = { ...entry(["飴"], ["あめ"], "candy"), pos: ["n"] };
    const rain = { ...entry(["雨"], ["あめ"], "rain"), common: 2, pos: ["n"] };
    const frog = { ...entry(["蛙"], ["とる"], "frog"), inKana: "always" as const, pos: ["n"] };
    const find = createDictionary([frog, eat, take, candy, rain]);
    expect(find({ ...word("とる", "トル"), pos: "動詞", conjugation: "五段・ラ行" })[0]).toBe(take);
    expect(find(word("あめ", "アメ"))[0]).toBe(rain);
  });

  test("keeps the order of a dictionary file made before words were told apart", () => {
    const old = [entry(["九"], ["この"], "nine"), entry(["此の"], ["この"], "this")];
    expect(createDictionary(old)(word("この", "コノ"))).toEqual(old);
  });

  test("keeps the others after it", () => {
    expect(find({ ...word("よく", "ヨク"), pos: "副詞" })).toEqual([well, greed]);
    expect(find(word("ねこ", "ネコ"))).toEqual([cat]);
  });

  test("does not change what is written with kanji", () => {
    expect(find(word("九", "キュウ"))).toEqual([nine]);
  });
});
