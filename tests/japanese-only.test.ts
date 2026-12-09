import { describe, expect, test } from "vitest";
import { japaneseOnly } from "../src/ocr-text";

describe("keeping only the Japanese of a scan", () => {
  test("drops lines without kana or kanji", () => {
    expect(japaneseOnly("Please Get off at Shiyakusho Station\n市役所前")).toBe("市役所前");
    expect(japaneseOnly("TEL 098 988")).toBe("");
  });

  test("drops English words beside Japanese ones", () => {
    expect(japaneseOnly("市役所Notice")).toBe("市役所");
    expect(japaneseOnly("居酒屋 タイム (Bar time)")).toBe("居酒屋タイム");
    expect(japaneseOnly("ＯＰＥＮ 営業中")).toBe("営業中");
  });

  test("keeps numbers written as part of the Japanese", () => {
    expect(japaneseOnly("3月10日")).toBe("3月10日");
    expect(japaneseOnly("10:00から")).toBe("10:00から");
    expect(japaneseOnly("２０２４年")).toBe("２０２４年");
  });

  test("keeps Japanese punctuation and marks", () => {
    expect(japaneseOnly("「お知らせ」・コーヒー、々。～")).toBe("「お知らせ」・コーヒー、々。～");
  });

  test("drops lines left with only marks", () => {
    expect(japaneseOnly("。\nOK!\n猫")).toBe("猫");
  });

  test("gives nothing for nothing", () => {
    expect(japaneseOnly("")).toBe("");
  });
});
