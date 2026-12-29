// @vitest-environment happy-dom
import { beforeAll, describe, expect, test } from "vitest";
import { card } from "../src/cards";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const readings = (text: string) => split(text).map((w) => `${w.surface} ${w.reading}`);

describe("a number and its counter", () => {
  test.each([
    ["二人", ["二人 フタリ"]],
    ["三本", ["三本 サンボン"]],
    ["10分", ["10分 ジュップン"]],
    ["六百円", ["六百円 ロッピャクエン"]],
    ["¥1,980", ["¥1,980 センキュウヒャクハチジュウエン"]],
    ["二十歳", ["二十歳 ハタチ"]],
    ["3階", ["3階 サンガイ"]],
  ])("are one word: %s", (text, expected) => {
    expect(readings(text)).toEqual(expected);
  });

  test("stand in their sentence like any other word", () => {
    expect(readings("二人で三本飲んだ")).toEqual(["二人 フタリ", "で デ", "三本 サンボン", "飲ん ノン", "だ ダ"]);
    expect(split("10分")[0]).toMatchObject({ base: "10分", romaji: "juppun", spoken: "ジュップン", pos: "名詞", meaning: "10 minutes" });
  });

  test("tell each part of a date and a time on its own", () => {
    expect(readings("2026年12月1日")).toEqual(["2026年 ニセンニジュウロクネン", "12月 ジュウニガツ", "1日 ツイタチ"]);
    expect(split("2026年12月1日").map((w) => w.meaning)).toEqual(["2026", "December 2026", "December 1, 2026"]);
    expect(readings("9時5分")).toEqual(["9時 クジ", "5分 ゴフン"]);
    expect(readings("午後7時半")).toEqual(["午後 ゴゴ", "7時半 シチジハン"]);
    expect(readings("2026.12.31")).toEqual(["2026.12.31 ニセンニジュウロクネンジュウニガツサンジュウイチニチ"]);
  });

  test("are left as they are inside a longer word", () => {
    expect(readings("一人暮らし")).toEqual(["一人暮らし ヒトリグラシ"]);
    expect(readings("十人十色")).not.toContain("十人 ジュウニン");
    expect(split("猫が好き")[0]!.meaning).toBeUndefined();
  });

  test.each([
    ["毎日三回食べる", "三回 サンカイ"],
    ["三人家族", "三人 サンニン"],
    ["三時頃", "三時 サンジ"],
    ["五分待つ", "五分 ゴフン"],
    ["三番目", "三番目 サンバンメ"],
  ])("are read before another word: %s", (text, expected) => {
    expect(readings(text)).toContain(expected);
  });

  test.each(["十分です", "一番好き", "三日月", "二人三脚", "一時停止", "数百円", "二三日"])("are not made out of %s", (text) => {
    expect(split(text).filter((w) => w.meaning)).toEqual([]);
  });

  test("without a counter are read as a plain number", () => {
    expect(readings("3年生")).toEqual(["3 サン", "年生 ネンセイ"]);
    expect(readings("50")).toEqual(["50 ゴジュウ"]);
    // Digits said one by one, or too many to say.
    expect(readings("0120")).toEqual(["0120 0120"]);
    expect(readings("03-1234-5678")).toContain("1234 1234");
  });

  test.each([
    ["1軒", ["1軒 イッケン"]],
    ["3軒目", ["3軒目 サンゲンメ"]],
    ["10件", ["10件 ジュッケン"]],
    ["1着", ["1着 イッチャク"]],
    ["1曲歌う", ["1曲 イッキョク", "歌う ウタウ"]],
    ["1週目", ["1週目 イッシュウメ"]],
    ["1週間", ["1週間 イッシュウカン"]],
    ["第1章", ["第1章 ダイイッショウ"]],
    ["第8課", ["第8課 ダイハッカ"]],
    ["1種類", ["1種類 イッシュルイ"]],
    ["6か所", ["6か所 ロッカショ"]],
    ["1ヶ国", ["1ヶ国 イッカコク"]],
  ])("shorten the number before a counter that asks for it: %s", (text, expected) => {
    expect(readings(text)).toEqual(expected);
  });

  test("say 4 as よ before 年生", () => {
    expect(readings("4年生")).toEqual(["4 ヨ", "年生 ネンセイ"]);
    expect(readings("四年生")).toEqual(["四 ヨ", "年生 ネンセイ"]);
  });

  test("say when something is", () => {
    expect(split("三日")[0]!.detail).toBe("副詞可能");
    expect(split("三本")[0]!.detail).toBe("数");
  });

  test("are found after a character that takes two places in a string", () => {
    expect(readings("🍣三本と𠮷野家で二人")).toEqual(expect.arrayContaining(["三本 サンボン", "二人 フタリ"]));
  });

  test("handle long text", () => {
    expect(split("三本飲む。".repeat(1000)).filter((w) => w.surface === "三本")).toHaveLength(1000);
  });
});

describe("the card of a number", () => {
  const word = () => split("3本")[0]!;

  test("tells what it counts", () => {
    const node = card(word(), [], "number");
    expect([...node.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["3 long, thin things"]);
    expect(node.textContent).not.toContain("No meaning found");
  });

  test("tells the meaning of the number first, then what the dictionary has", () => {
    const node = card(word(), [{ kanji: ["3本"], kana: ["さんぼん"], meanings: ["ippon"] }], "number");
    expect([...node.querySelectorAll("li")].map((li) => li.textContent)).toEqual([word().meaning, "ippon"]);
  });
});
