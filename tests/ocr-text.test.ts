import { describe, expect, test } from "vitest";
import { cleanOcrText } from "../src/ocr-text";

// The inputs are shortened from real Tesseract output.
describe("cleaning OCR text", () => {
  test("removes the spaces put between Japanese characters", () => {
    expect(cleanOcrText("私 は 猫 が 好き で す 。\n")).toBe("私は猫が好きです。");
    expect(cleanOcrText("コー ヒー を 飲ん だ ら 帰 り ま す 。")).toBe("コーヒーを飲んだら帰ります。");
  });

  test("removes spaces next to Japanese punctuation and brackets", () => {
    expect(cleanOcrText("宝くじ の 収益 金 は 、 身 近 な 街")).toBe("宝くじの収益金は、身近な街");
    expect(cleanOcrText("居酒屋 タイ ム （ 土曜 ）")).toBe("居酒屋タイム（土曜）");
  });

  test("keeps the spaces between English words and numbers", () => {
    expect(cleanOcrText("Please Get off at Shiyakusho Station")).toBe("Please Get off at Shiyakusho Station");
    expect(cleanOcrText("TEL 098 988")).toBe("TEL 098 988");
  });

  test("keeps separate lines separate", () => {
    expect(cleanOcrText("お 知ら せ\n平日\n")).toBe("お知らせ\n平日");
  });

  test("drops empty lines and lines that are only marks", () => {
    expect(cleanOcrText("山 火 事\n\n| 」 。\nーー ー =\n予 防")).toBe("山火事\n予防");
  });

  test("removes the bars read from borders", () => {
    expect(cleanOcrText("|市 役所 | Notice |\nTEL __098")).toBe("市役所Notice\nTEL 098");
  });

  test("gives nothing when no text was found", () => {
    expect(cleanOcrText("")).toBe("");
    expect(cleanOcrText(" \n | \n")).toBe("");
  });
});
