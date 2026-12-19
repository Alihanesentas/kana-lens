// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import type { Found } from "../src/ocr";
import { japaneseTexts } from "../src/scanner";

// A line of print as ML Kit hands it over: 40 pixels high, each letter as wide.
const SIZE = 40;
function line(text: string, left: number, top: number, size = SIZE): Found {
  const box = { left, top, right: left + [...text].length * size, bottom: top + size };
  return { text, box, words: [{ text, box }] };
}
const texts = (found: Found[]) => japaneseTexts(found).map((f) => f.text);

describe("putting the lines of one sentence back together", () => {
  const first = line("明日は友達と一緒に新しい", 100, 100);
  const second = line("映画を見に行く予定なので", 100, 170);
  const third = line("楽しみです", 100, 240);

  test("joins three lines read as three texts, with one box around them", () => {
    expect(japaneseTexts([first, second, third])).toEqual([
      { text: "明日は友達と一緒に新しい映画を見に行く予定なので楽しみです", box: { left: 100, top: 100, right: 580, bottom: 280 } },
    ]);
  });

  test("joins them in whatever order they were read", () => {
    expect(texts([third, first, second])).toEqual(["明日は友達と一緒に新しい映画を見に行く予定なので楽しみです"]);
  });

  test("joins a line to a text that already has two", () => {
    const two: Found = {
      text: `${first.text}\n${second.text}`,
      box: { left: 100, top: 100, right: 580, bottom: 210 },
      words: [...first.words!, ...second.words!],
    };
    expect(texts([two, third])).toEqual(["明日は友達と一緒に新しい映画を見に行く予定なので楽しみです"]);
  });

  test("joins lines set far apart", () => {
    expect(texts([first, line("映画を見に行く予定なので", 100, 196), line("楽しみです", 100, 292)])).toHaveLength(1);
  });

  test("joins centred lines", () => {
    expect(texts([first, line("映画を見に行く", 200, 170)])).toEqual(["明日は友達と一緒に新しい映画を見に行く"]);
  });

  test("joins lines of a picture held a little askew", () => {
    expect(texts([first, line("映画を見に行く予定なので", 115, 165, 42)])).toHaveLength(1);
  });

  test("joins a line that ends in English at the right edge", () => {
    const words = [line("明日は友達と一緒に", 100, 100), line("Osaka", 470, 100, 22)];
    words[1]!.box!.bottom = 140;
    const mixed: Found = { text: "明日は友達と一緒に Osaka", box: { left: 100, top: 100, right: 580, bottom: 140 }, words };
    expect(texts([mixed, second])).toEqual(["明日は友達と一緒に映画を見に行く予定なので"]);
  });

  test("starts a new text after the end of a sentence", () => {
    expect(texts([line("明日は映画を見に行きます。", 100, 100), line("とても楽しみにしています。", 100, 170)])).toHaveLength(2);
    expect(texts([line("一緒に映画を見ませんか?", 100, 100), line("はい、ぜひ見たいです", 100, 170)])).toHaveLength(2);
  });

  test("starts a new text after a line that stopped short of the edge", () => {
    expect(texts([line("お知らせがあります", 100, 100), line("明日は友達と一緒に新しい映画を", 100, 170)])).toHaveLength(2);
    expect(texts([first, third, line("今日は家で本を読んでいる", 100, 310)])).toHaveLength(3);
  });

  test("keeps short signs apart", () => {
    expect(texts([line("出口", 100, 100), line("入り口", 100, 160)])).toEqual(["出口", "入り口"]);
  });

  test("keeps the dishes of a menu apart", () => {
    expect(texts([line("チャーシューメン", 100, 100), line("味噌ラーメン", 100, 160)])).toHaveLength(2);
    expect(texts([line("焼き鳥の盛り合わせ800円", 100, 100), line("鶏の唐揚げ定食600円", 100, 160)])).toHaveLength(2);
    expect(texts([line("・飲み物は別料金です", 100, 100), line("・お席は二時間まで", 100, 160)])).toHaveLength(2);
  });

  test("keeps a title apart from the smaller text below it", () => {
    expect(texts([line("夏祭りのお知らせ", 100, 100, 80), line("今年も川の近くで行います", 100, 200)])).toHaveLength(2);
  });

  test("keeps paragraphs and columns apart", () => {
    expect(texts([first, line("映画を見に行く予定なので", 100, 220)])).toHaveLength(2);
    expect(texts([first, line("映画を見に行く予定なので", 700, 170)])).toHaveLength(2);
  });

  test("follows each of two columns by itself", () => {
    const beside = [line("この店は朝の九時から夜の", 700, 105), line("八時まで開いています", 700, 175)];
    expect(texts([first, beside[0]!, second, beside[1]!])).toEqual([
      "明日は友達と一緒に新しい映画を見に行く予定なので",
      "この店は朝の九時から夜の八時まで開いています",
    ]);
  });
});
