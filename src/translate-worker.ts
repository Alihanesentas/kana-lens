import { env, pipeline, type ProgressInfo } from "@huggingface/transformers";
// The runtime files of transformers' own ONNX runtime, not the voice's (see vite.config.ts).
import runtimeCode from "translation-runtime/ort-wasm-simd-threaded.asyncify.mjs?url";
import runtimeBinary from "translation-runtime/ort-wasm-simd-threaded.asyncify.wasm?url";
import { loadOnce } from "./load-once";
import { loadingReport } from "./model-loading";
import { createTranslator, type Pair, type Translate } from "./translator";

// In the browser the models come from our own server (`npm run model`), nothing from outside.
// The Android app would be twice as big with them inside, so it starts this worker as "remote":
// the models are downloaded from Hugging Face the first time and the WebView keeps them.
const remote = self.name === "remote";
env.allowRemoteModels = remote;
env.allowLocalModels = !remote;
env.localModelPath = "/models/";
env.useBrowserCache = remote;
env.backends.onnx.wasm!.wasmPaths = { mjs: runtimeCode, wasm: runtimeBinary };

// FuguMT by staka for Japanese and English, made ready for Transformers.js by Kadonox. Turkish goes
// through English with opus-mt by Helsinki-NLP, as no small model turns it into Japanese directly.
const JA_EN = "Kadonox/fugumt-ja-en-onnx";
const EN_JA = "Kadonox/fugumt-en-ja-onnx";
const TR_EN = "Xenova/opus-mt-tr-en";
const DECODER = "onnx/decoder_model_merged_quantized.onnx";

const loading = loadingReport((state) => self.postMessage({ loading: state }));

// Whether the model still has to come over the network, which takes far longer than reading it.
async function mustDownload(name: string) {
  if (!remote) return false;
  const cache = await caches.open(env.cacheKey);
  return !(await cache.match(`${env.remoteHost}${name}/resolve/main/${DECODER}`));
}

const models = new Map<string, () => Promise<Translate>>();
const model = (name: string) => {
  let load = models.get(name);
  if (!load) {
    load = loadOnce(async () => {
      const download = await mustDownload(name);
      return loading.during(download, async () => {
        console.info(`Translation: loading ${name}`);
        const progress_callback = (info: ProgressInfo) => {
          if (info.status === "progress") loading.file(`${name}/${info.file}`, info.loaded, info.total);
        };
        const translator = await pipeline("translation", name, { dtype: "q8", progress_callback });
        console.info(`Translation: ${name} loaded`);
        return async (text: string) =>
          ((await translator(text, { no_repeat_ngram_size: 3 } as Record<string, unknown>)) as { translation_text: string }[])[0]!
            .translation_text;
      });
    });
    models.set(name, load);
  }
  return load();
};

// Out of Japanese only the Japanese sentences are sent; into it, all of them.
const every = () => true;
const translators: Record<Pair, Translate> = {
  "ja>en": createTranslator(() => model(JA_EN)),
  "en>ja": createTranslator(() => model(EN_JA), every),
  "tr>en": createTranslator(() => model(TR_EN), every),
  // Both models load at once, so the bar fills once instead of twice.
  "tr>ja": createTranslator(async () => {
    await Promise.all([model(TR_EN), model(EN_JA)]);
    return async (text) => translators["en>ja"](await translators["tr>en"](text));
  }, every),
};

// One translation at a time: the model cannot run two at once.
let queue = Promise.resolve();
self.onmessage = ({ data: { id, text, pair } }: MessageEvent<{ id: number; text: string; pair: Pair }>) => {
  queue = queue.then(async () => {
    try {
      const start = performance.now();
      const result = await translators[pair](text);
      if (text) console.info(`Translation: ${Math.round(performance.now() - start)} ms for ${text}`);
      self.postMessage({ id, result });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
};
