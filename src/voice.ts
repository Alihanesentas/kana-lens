// The Japanese voice that comes with the app: Piper Plus with its CSS10 Japanese model, run in the page.
// It works the same on every phone and computer, with no network and no voices to install.
import { loadOnce } from "./load-once";
import { rememberedSpeech, type Player, type Speak, type Synthesize } from "./speech";

type Options = {
  load: () => Promise<Synthesize>;
  player: Player;
  // Told while the voice is being loaded, which takes a few seconds the first time.
  loading?: (busy: boolean) => void;
  failed?: (error: unknown) => void;
  // How many sounds are kept to be played again.
  keep?: number;
};

export function bundledVoice({ load, player, loading, failed, keep }: Options): Speak {
  const ready = loadOnce(async () => {
    loading?.(true);
    try {
      return await load();
    } finally {
      loading?.(false);
    }
  });
  return rememberedSpeech(async (text) => (await ready())(text), player, (_, error) => failed?.(error), keep);
}

// Everything is served by the app itself: the model from public/voice (npm run voice),
// the reading of kanji from Piper Plus's WebAssembly, which holds its own dictionary.
export async function loadPiper(): Promise<Synthesize> {
  const [{ PiperPlus }, ort, reader] = await Promise.all([
    import("piper-plus"),
    import("onnxruntime-web"),
    import("piper-plus/wasm/multilingual"),
  ]);
  const tts = await PiperPlus.initialize({
    model: `${location.origin}/voice/css10-ja.onnx`,
    ort,
    wasmLoader: async () => {
      await reader.default();
      return reader;
    },
  });
  return async (text) => (await tts.synthesize(text, { language: "ja" })).toBlob();
}
