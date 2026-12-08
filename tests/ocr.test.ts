import { describe, expect, test, vi } from "vitest";
import { confidentText, createReader } from "../src/ocr";

describe("the photo reader", () => {
  const read = async () => "猫";

  test("loads only when first used, and only once", async () => {
    const load = vi.fn(async () => read);
    const reader = createReader(load);
    expect(load).not.toHaveBeenCalled();
    await reader(new Blob());
    await reader(new Blob());
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("tries loading again after a failure", async () => {
    const load = vi.fn(async () => read).mockRejectedValueOnce(new Error("offline"));
    const reader = createReader(load);
    await expect(reader(new Blob())).rejects.toThrow("offline");
    expect(await reader(new Blob())).toBe("猫");
  });
});

// The numbers are taken from real Tesseract output.
describe("leaving out guessed lines", () => {
  test("keeps only the lines Tesseract is fairly sure of", () => {
    const lines = [
      { text: "名 古屋 城\n", confidence: 92 },
      { text: "ニニ ニー ニニ\n", confidence: 23 },
      { text: "市 役所\n", confidence: 54 },
    ];
    expect(confidentText([{ paragraphs: [{ lines }] }])).toBe("名 古屋 城\n市 役所\n");
  });

  test("gives nothing when there are no blocks", () => {
    expect(confidentText(null)).toBe("");
  });
});
