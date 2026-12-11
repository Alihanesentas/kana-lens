import { loadOnce } from "./load-once";

// Where a text was found in the photo, in its pixels.
export type Box = { left: number; top: number; right: number; bottom: number };
// One block of text, such as a sign or a paragraph, with its lines on separate lines.
// `words` are its words with their own boxes, when the reader gives them.
export type Found = { text: string; box?: Box; words?: Found[] };
export type ReadPhoto = (photo: Blob) => Promise<Found[]>;

type Block = {
  bbox: { x0: number; y0: number; x1: number; y1: number };
  paragraphs: { lines: { text: string; confidence: number }[] }[];
};

// On photos Tesseract also "reads" tiles and shadows, with low confidence.
export function confidentBlocks(blocks: Block[] | null): Found[] {
  return (blocks ?? []).flatMap(({ bbox, paragraphs }) => {
    const lines = paragraphs.flatMap((paragraph) => paragraph.lines).filter((line) => line.confidence >= 50);
    if (lines.length === 0) return [];
    return [{ text: lines.map((line) => line.text).join(""), box: { left: bbox.x0, top: bbox.y0, right: bbox.x1, bottom: bbox.y1 } }];
  });
}

export function createReader(load: () => Promise<ReadPhoto>): ReadPhoto {
  const reader = loadOnce(load);
  return async (photo) => (await reader())(photo);
}

// Tesseract runs in its own worker. It is downloaded when the first photo is chosen.
export const readWithTesseract = createReader(async () => {
  const { createWorker } = await import("tesseract.js");
  // Full addresses: the worker cannot resolve relative ones.
  const files = `${location.origin}/ocr`;
  const worker = await createWorker("jpn", 1, {
    workerPath: `${files}/worker.min.js`,
    corePath: files,
    langPath: files,
    gzip: false,
    logger: ({ status, progress }) => console.info(`OCR: ${status} ${Math.round(progress * 100)}%`),
  });
  return async (photo) => confidentBlocks((await worker.recognize(photo, {}, { blocks: true })).data.blocks);
});
