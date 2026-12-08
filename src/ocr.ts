export type ReadPhoto = (photo: Blob) => Promise<string>;

type Block = { paragraphs: { lines: { text: string; confidence: number }[] }[] };

// On photos Tesseract also "reads" tiles and shadows, with low confidence.
export function confidentText(blocks: Block[] | null): string {
  const lines = (blocks ?? []).flatMap((block) => block.paragraphs).flatMap((paragraph) => paragraph.lines);
  return lines.filter((line) => line.confidence >= 50).map((line) => line.text).join("");
}

export function createReader(load: () => Promise<ReadPhoto>): ReadPhoto {
  let reader: Promise<ReadPhoto> | undefined;
  return async (photo) => {
    reader ??= load().catch((error) => {
      reader = undefined;
      throw error;
    });
    return (await reader)(photo);
  };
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
  return async (photo) => confidentText((await worker.recognize(photo, {}, { blocks: true })).data.blocks);
});
