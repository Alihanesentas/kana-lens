import { pipeline } from "@huggingface/transformers";
import { createTranslator } from "./translator";

const translate = createTranslator(async () => {
  const model = await pipeline("translation", "Xenova/opus-mt-ja-en", { dtype: "q8" });
  return async (text) => ((await model(text)) as { translation_text: string }[])[0].translation_text;
});

// One translation at a time: the model cannot run two at once.
let queue = Promise.resolve();
self.onmessage = ({ data: { id, text } }: MessageEvent<{ id: number; text: string }>) => {
  queue = queue.then(async () => {
    try {
      self.postMessage({ id, result: await translate(text) });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
};
