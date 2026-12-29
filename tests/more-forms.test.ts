// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { moreForms, moreFormsOf } from "../src/more-forms";

const forms = (base: string, type: string, pos = "動詞", meaning = "to do") =>
  Object.fromEntries((moreFormsOf(base, type, pos, meaning) ?? []).map((f) => [f.label, f.form]));

describe("more forms of verbs", () => {
  test("of a る verb", () => {
    expect(forms("食べる", "一段")).toEqual({
      "polite negative": "食べません",
      "polite past": "食べました",
      "past negative": "食べなかった",
      "want to": "食べたい",
      "be doing": "食べている",
      "please do": "食べてください",
      "let’s": "食べよう",
      "can": "食べられる",
      "if, when": "食べたら",
      "if": "食べれば",
      "passive": "食べられる",
      "make or let do": "食べさせる",
      "command": "食べろ",
      "do not": "食べるな",
    });
  });

  test.each([
    ["書く", "五段・カ行イ音便", "書こう", "書ける", "書けば", "書かれる", "書かせる", "書け"],
    ["行く", "五段・カ行促音便", "行こう", "行ける", "行けば", "行かれる", "行かせる", "行け"],
    ["泳ぐ", "五段・ガ行", "泳ごう", "泳げる", "泳げば", "泳がれる", "泳がせる", "泳げ"],
    ["話す", "五段・サ行", "話そう", "話せる", "話せば", "話される", "話させる", "話せ"],
    ["待つ", "五段・タ行", "待とう", "待てる", "待てば", "待たれる", "待たせる", "待て"],
    ["死ぬ", "五段・ナ行", "死のう", "死ねる", "死ねば", "死なれる", "死なせる", "死ね"],
    ["遊ぶ", "五段・バ行", "遊ぼう", "遊べる", "遊べば", "遊ばれる", "遊ばせる", "遊べ"],
    ["飲む", "五段・マ行", "飲もう", "飲める", "飲めば", "飲まれる", "飲ませる", "飲め"],
    ["帰る", "五段・ラ行", "帰ろう", "帰れる", "帰れば", "帰られる", "帰らせる", "帰れ"],
    ["買う", "五段・ワ行促音便", "買おう", "買える", "買えば", "買われる", "買わせる", "買え"],
    ["勉強する", "サ変・スル", "勉強しよう", "勉強できる", "勉強すれば", "勉強される", "勉強させる", "勉強しろ"],
    ["来る", "カ変・来ル", "来よう", "来られる", "来れば", "来られる", "来させる", "来い"],
    ["くる", "カ変・クル", "こよう", "こられる", "くれば", "こられる", "こさせる", "こい"],
  ])("of %s", (base, type, lets, can, when, passive, make, command) => {
    const found = forms(base, type);
    expect([found["let’s"], found["can"], found["if"], found["passive"], found["make or let do"], found["command"]]).toEqual([
      lets, can, when, passive, make, command,
    ]);
  });

  test("of する and くる standing alone, which the word splitter takes for other verbs", () => {
    expect(forms("する", "五段・ラ行")).toMatchObject({ "polite past": "しました", "can": "できる", "past negative": "しなかった" });
    expect(forms("くる", "五段・ラ行")).toMatchObject({ "polite past": "きました", "can": "こられる", "past negative": "こなかった" });
    // Either いる (to be) or 要る (to need): not guessed at.
    expect(moreFormsOf("いる", "五段・ラ行", "動詞", "to be")).toBeUndefined();
  });

  test("of おっしゃる, 問う and ゆく standing alone, which it also takes for other verbs", () => {
    expect(forms("おっしゃる", "五段・ラ行")).toMatchObject({ "polite past": "おっしゃいました", "command": "おっしゃい" });
    expect(forms("問う", "五段・ワ行促音便")).toMatchObject({ "please do": "問うてください", "if, when": "問うたら" });
    expect(forms("ゆく", "五段・カ行イ音便")["if, when"]).toBe("いったら");
  });

  test.each(["有る", "在る"])("of %s as those of ある", (base) => {
    const found = forms(base, "五段・ラ行");
    expect(found["past negative"]).toBe("なかった");
    expect(Object.keys(found)).toEqual(Object.keys(forms("ある", "五段・ラ行")));
  });

  test.each([
    ["やってくる", "カ変・クル", "やってきました", "やってこなかった", "やってこられる", "やってこい", "やってくるな"],
    ["やって来る", "カ変・来ル", "やって来ました", "やって来なかった", "やって来られる", "やって来い", "やって来るな"],
  ])("of %s, with what comes before 来る kept", (base, type, past, negative, can, command, dont) => {
    const found = forms(base, type);
    expect([found["polite past"], found["past negative"], found["can"], found["command"], found["do not"]]).toEqual([past, negative, can, command, dont]);
  });

  test("of くれる and ある, which lack some or say them another way", () => {
    expect(forms("くれる", "一段・クレル")["command"]).toBe("くれ");
    const aru = forms("ある", "五段・ラ行");
    expect(aru["past negative"]).toBe("なかった");
    expect(aru["polite negative"]).toBe("ありません");
    expect(aru["if"]).toBe("あれば");
    expect(Object.keys(aru)).not.toContain("can");
    expect(Object.keys(aru)).not.toContain("command");
    expect(Object.keys(aru)).not.toContain("be doing");
  });

  test("leave out what one cannot do on purpose for verbs of being able, seen and understood", () => {
    for (const [base, meaning] of [["行ける", "to be able to go"], ["見える", "to be seen"], ["できる", "to be able (in a position) to do"]] as const) {
      const found = forms(base, "一段", "動詞", meaning);
      expect(found["polite past"]).toBe(base.slice(0, -1) + "ました");
      expect(Object.keys(found)).not.toContain("can");
      expect(Object.keys(found)).not.toContain("command");
    }
    expect(Object.keys(forms("分かる", "五段・ラ行", "動詞", "to understand"))).not.toContain("can");
  });

  test("are not made up for a potential verb the dictionary does not list, or an old one", () => {
    expect(Object.keys(forms("書ける", "一段", "動詞", ""))).not.toContain("can");
    expect(moreFormsOf("信ずる", "サ変・−ズル", "動詞", "to believe")).toBeUndefined();
    expect(moreFormsOf("猫", "", "名詞", "cat")).toBeUndefined();
  });
});

describe("more forms of adjectives", () => {
  test("do not offer かわいそう, which is no longer to look cute but pitiful", () => {
    expect(Object.keys(forms("かわいい", "形容詞・イ段", "形容詞"))).not.toContain("looks");
    expect(Object.keys(forms("可愛い", "形容詞・アウオ段", "形容詞"))).not.toContain("looks");
  });

  test("of 気持ちいい, which ends in いい, and かわいい, which only looks so", () => {
    expect(forms("気持ちいい", "不変化型", "形容詞")).toMatchObject({ "polite past": "気持ちよかったです", "adverb": "気持ちよく", "looks": "気持ちよさそう", "noun": "気持ちよさ" });
    expect(forms("かわいい", "形容詞・イ段", "形容詞")).toMatchObject({ "polite past": "かわいかったです", "adverb": "かわいく" });
  });

  test("of an い adjective", () => {
    expect(forms("高い", "形容詞・アウオ段", "形容詞")).toEqual({
      "polite negative": "高くないです",
      "polite past": "高かったです",
      "past negative": "高くなかった",
      "adverb": "高く",
      "if, when": "高かったら",
      "if": "高ければ",
      "looks": "高そう",
      "too": "高すぎる",
      "noun": "高さ",
    });
  });

  test("of いい and ない, which are irregular", () => {
    expect(forms("いい", "形容詞・イイ", "形容詞")).toMatchObject({ "adverb": "よく", "looks": "よさそう", "if": "よければ" });
    expect(forms("ない", "形容詞・アウオ段", "形容詞")).toMatchObject({ "looks": "なさそう", "too": "なさすぎる" });
  });
});

describe("that it looks good, or looks to be missing", () => {
  test.each([
    ["よい", "よさそう"], ["良い", "良さそう"], ["気持ちよい", "気持ちよさそう"], ["心地よい", "心地よさそう"], ["仲良い", "仲良さそう"],
    ["無い", "無さそう"], ["つよい", "つよそう"], ["少ない", "少なそう"],
  ])("%s: %s", (base, looks) => {
    expect(forms(base, "形容詞・アウオ段", "形容詞")["looks"]).toBe(looks);
  });

  test("無い is 無さすぎる, as ない is なさすぎる", () => {
    expect(forms("無い", "形容詞・アウオ段", "形容詞")["too"]).toBe("無さすぎる");
  });
});

describe("the list on a card", () => {
  const word = { surface: "食べ", base: "食べる", reading: "タベ", romaji: "tabe", pos: "動詞", conjugation: "一段" };

  test("is folded away and opens without closing the card", () => {
    const card = document.createElement("article");
    const clicked = vi.fn();
    card.addEventListener("click", clicked);
    const list = moreForms(word, [{ kanji: ["食べる"], kana: ["たべる"], meanings: ["to eat"] }])!;
    card.append(list);
    expect(list.tagName).toBe("DETAILS");
    expect(list.querySelector("summary")!.textContent).toBe("More forms");
    expect(list.querySelectorAll("tr")).toHaveLength(14);
    expect(list.querySelector("td")!.lang).toBe("ja");
    list.querySelector("summary")!.click();
    expect(clicked).not.toHaveBeenCalled();
  });

  test("is left out for words that have none", () => {
    expect(moreForms({ ...word, pos: "名詞", conjugation: undefined }, [])).toBeUndefined();
  });
});
