import { env, pipeline } from "@huggingface/transformers";
// The runtime files of transformers' own ONNX runtime, not the voice's (see vite.config.ts).
import runtimeCode from "translation-runtime/ort-wasm-simd-threaded.asyncify.mjs?url";
import runtimeBinary from "translation-runtime/ort-wasm-simd-threaded.asyncify.wasm?url";
import { createTranslator } from "./translator";

// Everything comes from our own server (`npm run model`), nothing from outside.
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/models/";
env.useBrowserCache = false;
env.backends.onnx.wasm!.wasmPaths = { mjs: runtimeCode, wasm: runtimeBinary };

const translate = createTranslator(async () => {
  console.info("Translation: loading the model");
  const model = await pipeline("translation", "Kadonox/fugumt-ja-en-onnx", { dtype: "q8" });
  console.info("Translation: model loaded");
  return async (text) => ((await model(text, { no_repeat_ngram_size: 3 } as Record<string, unknown>)) as { translation_text: string }[])[0].translation_text;
});

// One translation at a time: the model cannot run two at once.
let queue = Promise.resolve();
self.onmessage = ({ data: { id, text } }: MessageEvent<{ id: number; text: string }>) => {
  queue = queue.then(async () => {
    try {
      const start = performance.now();
      const result = await translate(text);
      console.info(`Translation: ${Math.round(performance.now() - start)} ms for ${text}`);
      self.postMessage({ id, result });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
};
