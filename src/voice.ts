// The Japanese voice that comes with the app: Piper Plus with its CSS10 Japanese model, run in the page.
// It works the same on every phone and computer, with no network and no voices to install.
import type { Player, Speak } from "./speech";

type Synthesize = (text: string) => Promise<Blob>;

type Options = {
  load: () => Promise<Synthesize>;
  player: Player;
  // Told while the voice is being loaded, which takes a few seconds the first time.
  loading?: (busy: boolean) => void;
  failed?: (error: unknown) => void;
};

export function bundledVoice({ load, player, loading, failed }: Options): Speak {
  let voice: Promise<Synthesize> | undefined;
  const sounds = new Map<string, Promise<Blob>>();
  let latest = 0;

  function ready(): Promise<Synthesize> {
    if (!voice) {
      loading?.(true);
      voice = load().then(
        (synthesize) => {
          loading?.(false);
          return synthesize;
        },
        (error) => {
          loading?.(false);
          voice = undefined;
          throw error;
        },
      );
    }
    return voice;
  }

  return (text) => {
    const request = ++latest;
    player.stop();
    let sound = sounds.get(text);
    if (!sound) {
      sound = ready().then((synthesize) => synthesize(text));
      sounds.set(text, sound);
      // A failed sound is made again next time.
      sound.catch(() => sounds.delete(text));
    }
    sound.then(
      (audio) => request === latest && player.play(audio),
      (error) => {
        console.error(error);
        if (request === latest) failed?.(error);
      },
    );
  };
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
