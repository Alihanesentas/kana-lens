import { describe, expect, test, vi } from "vitest";
import { confidentBlocks, createReader } from "../src/ocr";

describe("the photo reader", () => {
  const read = async () => [{ text: "猫" }];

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
    expect(await reader(new Blob())).toEqual([{ text: "猫" }]);
  });
});

// The numbers are taken from real Tesseract output.
describe("leaving out guessed lines", () => {
  const box = { x0: 10, y0: 20, x1: 300, y1: 80 };

  test("keeps only the lines Tesseract is fairly sure of, block by block, with where they are", () => {
    const lines = [
      { text: "名 古屋 城\n", confidence: 92 },
      { text: "ニニ ニー ニニ\n", confidence: 23 },
      { text: "市 役所\n", confidence: 54 },
    ];
    const other = { bbox: { x0: 0, y0: 100, x1: 50, y1: 120 }, paragraphs: [{ lines: [{ text: "東\n", confidence: 80 }] }] };
    expect(confidentBlocks([{ bbox: box, paragraphs: [{ lines }] }, other])).toEqual([
      { text: "名 古屋 城\n市 役所\n", box: { left: 10, top: 20, right: 300, bottom: 80 } },
      { text: "東\n", box: { left: 0, top: 100, right: 50, bottom: 120 } },
    ]);
  });

  test("drops a block with no line it is sure of", () => {
    const unsure = { bbox: box, paragraphs: [{ lines: [{ text: "ニニ", confidence: 20 }] }] };
    expect(confidentBlocks([unsure])).toEqual([]);
  });

  test("gives nothing when there are no blocks", () => {
    expect(confidentBlocks(null)).toEqual([]);
  });
});
