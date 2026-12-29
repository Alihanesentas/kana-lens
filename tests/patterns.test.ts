// @vitest-environment happy-dom
import { beforeAll, describe, expect, test } from "vitest";
import { patternList, patternsIn } from "../src/patterns";
import { sentence } from "../src/sentence";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const found = (text: string) => patternsIn(split(text)).map((p) => `${p.name} ${p.text}`);

describe("grammar patterns in a sentence", () => {
  test.each([
    ["ここで食べてください", "〜てください 食べてください"],
    ["ここで食べないでください", "〜ないでください 食べないでください"],
    ["待ってください", "〜てください 待ってください"],
    ["飲んでください", "〜てください 飲んでください"],
    ["食べてもいいですか", "〜てもいい 食べてもいい"],
    ["食べてはいけません", "〜てはいけない 食べてはいけません"],
    ["入ってはいけない", "〜てはいけない 入ってはいけない"],
    ["食べなければなりません", "〜なければならない 食べなければなりません"],
    ["行かなくてはいけない", "〜なければならない 行かなくてはいけない"],
    ["行かないといけない", "〜なければならない 行かないといけない"],
    ["もう行かなきゃ", "〜なければならない 行かなきゃ"],
    ["食べなくてもいい", "〜なくてもいい 食べなくてもいい"],
    ["日本に行ったことがある", "〜たことがある 行ったことがある"],
    ["寿司を食べたことがありますか", "〜たことがある 食べたことがあり"],
    ["泳ぐことができる", "〜ことができる 泳ぐことができる"],
    ["早く寝たほうがいい", "〜たほうがいい 寝たほうがいい"],
    ["行かないほうがいい", "〜ないほうがいい 行かないほうがいい"],
    ["猫が寝ている", "〜ている 寝ている"],
    ["窓が開けてある", "〜てある 開けてある"],
    ["予約しておく", "〜ておく 予約しておく"],
    ["忘れてしまった", "〜てしまう 忘れてしまった"],
    ["食べてみる", "〜てみる 食べてみる"],
    ["来てほしい", "〜てほしい 来てほしい"],
    ["友達に書いてもらう", "〜てもらう 書いてもらう"],
    ["友達が書いてくれた", "〜てくれる 書いてくれ"],
    ["食べてから行く", "〜てから 食べてから"],
    ["行くつもりです", "〜つもり 行くつもり"],
    ["高いと思います", "〜と思う 高いと思い"],
    ["行こうと思う", "〜ようと思う 行こうと思う"],
    ["食べようとする", "〜ようとする 食べようとする"],
    ["食べながら話す", "〜ながら 食べながら"],
    ["食べる前に", "〜前に 食べる前に"],
    ["食べた後で", "〜た後で 食べた後で"],
    ["食べたり飲んだりする", "〜たり〜たりする 食べたり飲んだりする"],
    ["雨が降るかもしれない", "〜かもしれない 降るかもしれない"],
    ["雨が降るでしょう", "〜でしょう 降るでしょう"],
    ["来るはずです", "〜はず 来るはず"],
    ["雨が降るそうです", "〜そうだ 降るそう"],
    ["おいしそうです", "〜そう おいしそう"],
    ["日本に行くことにした", "〜ことにする 行くことにし"],
    ["行くことになった", "〜ことになる 行くことになった"],
    ["話せるようになった", "〜ようになる 話せるようになった"],
    ["映画を見に行く", "〜に行く 見に行く"],
    ["行きましょう", "〜ましょう 行きましょう"],
    ["行きませんか", "〜ませんか 行きませんか"],
    ["食べすぎた", "〜すぎる 食べすぎ"],
    ["読みやすい", "〜やすい 読みやすい"],
    ["読みにくい", "〜にくい 読みにくい"],
    ["猫しかいない", "〜しか〜ない 猫しかいない"],
    ["着いたばかりです", "〜たばかり 着いたばかり"],
    ["高くなる", "〜くなる 高くなる"],
    ["好きになる", "〜になる 好きになる"],
    ["静かにする", "〜にする 静かにする"],
    ["勉強するために", "〜ために 勉強するために"],
    ["読めば読むほど", "〜ば〜ほど 読めば読むほど"],
    ["食べずに寝た", "〜ずに 食べずに"],
    ["まだ食べていない", "まだ〜ていない まだ食べていない"],
    ["高いのに買った", "〜のに 高いのに"],
    ["薬を飲んだほうがいいですよ", "〜たほうがいい 飲んだほうがいい"],
    ["本を読んだことがある", "〜たことがある 読んだことがある"],
    ["教えていただけませんか", "〜ていただけませんか 教えていただけませんか"],
    ["朝ご飯を食べないで出かけた", "〜ないで 食べないで"],
    ["言わないでほしい", "〜ないでほしい 言わないでほしい"],
    ["忘れないようにする", "〜ようにする 忘れないようにする"],
    ["日本について話す", "〜について 日本について"],
  ])("%s", (text, expected) => {
    expect(found(text)).toContain(expected);
  });

  test("gives the longest one that fits and not its parts too", () => {
    expect(found("食べなくてもいい")).toEqual(["〜なくてもいい 食べなくてもいい"]);
    expect(found("まだ食べていない")).toEqual(["まだ〜ていない まだ食べていない"]);
    expect(found("行こうと思っている")).toEqual(["〜ようと思う 行こうと思って", "〜ている 思っている"]);
  });

  test("does not take 〜ていただけませんか for 〜ている", () => {
    expect(found("教えていただけませんか").map((f) => f.split(" ")[0])).toEqual(["〜ていただけませんか"]);
  });

  test("finds several in the order they stand, each once", () => {
    expect(found("音楽を聞きながら勉強してもいいです。食べながら話す。").map((f) => f.split(" ")[0])).toEqual(["〜ながら", "〜てもいい"]);
  });

  test.each(["私は学生です。", "猫が好き", "駅で友達に会う", "東京と京都", "", "いい天気"])("finds none in %s", (text) => {
    expect(found(text)).toEqual([]);
  });

  test("takes little time for a long text", () => {
    const words = split("食べたり飲んだりしてもいいですか。猫しか".repeat(400));
    const start = performance.now();
    patternsIn(words);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("the list of patterns", () => {
  test("is folded away under how many there are", () => {
    const node = patternList(split("食べてもいいですか"))!;
    expect(node.tagName).toBe("DETAILS");
    expect(node.querySelector("summary")!.textContent).toBe("Grammar (1)");
    const row = node.querySelector("li")!;
    expect(row.querySelector(".pattern")!.textContent).toBe("〜てもいい");
    expect(row.querySelector(".pattern-text")!.textContent).toBe("食べてもいい");
    expect(row.querySelector(".meaning")!.textContent).toContain("may");
  });

  test("is left out when there are none", () => {
    expect(patternList(split("猫が好き"))).toBeUndefined();
  });
});

test("the list stands right under the phrases of the sentence", () => {
  const text = "食べてもいいですか";
  const node = sentence(text, split(text), { furiganaToggle: () => document.createElement("button") });
  expect(node.querySelector(".phrases")!.nextElementSibling!.className).toBe("patterns");
});
