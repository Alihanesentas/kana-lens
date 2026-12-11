import { env, pipeline, type ProgressInfo } from "@huggingface/transformers";
// The runtime files of transformers' own ONNX runtime, not the voice's (see vite.config.ts).
import runtimeCode from "translation-runtime/ort-wasm-simd-threaded.asyncify.mjs?url";
import runtimeBinary from "translation-runtime/ort-wasm-simd-threaded.asyncify.wasm?url";
import { loadOnce } from "./load-once";
import { loadingReport } from "./model-loading";
import { englishSentences, tidyEnglish } from "./tidy-english";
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

// FuguMT by staka, made ready for Transformers.js by Kadonox.
const JA_EN = "Kadonox/fugumt-ja-en-onnx";
const EN_JA = "Kadonox/fugumt-en-ja-onnx";
const DECODER = "onnx/decoder_model_merged_quantized.onnx";

// Turkish went through English with opus-mt, which lost the meaning; the phones that downloaded it
// get its 117 MB back. This can go once no phone has it any more.
if (remote) {
  void caches.open(env.cacheKey).then(async (cache) => {
    for (const request of await cache.keys()) if (request.url.includes("/opus-mt-tr-en/")) await cache.delete(request);
  });
}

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

// Out of Japanese only the Japanese sentences are sent. English goes one tidied sentence at a time.
const translators: Record<Pair, Translate> = {
  "ja>en": createTranslator(() => model(JA_EN)),
  "en>ja": createTranslator(
    async () => {
      const translate = await model(EN_JA);
      return (sentence) => translate(tidyEnglish(sentence));
    },
    { needed: () => true, split: englishSentences, join: "" },
  ),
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
