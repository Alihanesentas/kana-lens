// The Japanese voice that comes with the app: Kokoro with its jf_gongitsune voice, run in the page.
// It works the same on every phone and computer, with no network and no voices to install.
import { loadOnce } from "./load-once";
import { sentenceSounds, type Spoken } from "./phonemes";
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

// The model's numbers for the sounds of Japanese, from its tokenizer.json. 0 marks the start and the
// end; what it has no number for is left out, as its tokenizer does.
const IDS: Record<string, number> = {
  ";": 1, ":": 2, ",": 3, ".": 4, "!": 5, "?": 6, "—": 9, "…": 10, '"': 11, "(": 12, ")": 13, "“": 14, "”": 15, " ": 16,
  "ʣ": 18, "ʥ": 19, "ʦ": 20, "ʨ": 21, "ᵝ": 22,
  a: 43, b: 44, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53, m: 55, n: 56, o: 57, p: 58, s: 61, t: 62, v: 64, z: 68,
  β: 75, ɕ: 77, ç: 78, ɡ: 92, ɨ: 101, ɯ: 110, ŋ: 112, ɲ: 114, ɴ: 115, ɸ: 118, ɾ: 125, ʔ: 148, ː: 158, ʲ: 164,
};

// The model takes at most 510 numbers; longer text is said in parts, cut between words.
export const MAX_SOUNDS = 500;

export function soundIds(sounds: string): number[] {
  return [0, ...[...sounds].flatMap((s) => (IDS[s] === undefined ? [] : [IDS[s]])), 0];
}

export function parts(sounds: string, max = MAX_SOUNDS): string[] {
  const out: string[] = [];
  let part = "";
  for (const word of sounds.split(" ")) {
    if (part && part.length + 1 + word.length > max) {
      out.push(part);
      part = "";
    }
    part = part ? `${part} ${word}` : word.slice(0, max);
  }
  if (part) out.push(part);
  return out;
}

export function wav(samples: Float32Array, rate: number): Blob {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  data.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  text(36, "data");
  data.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => data.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([data.buffer], { type: "audio/wav" });
}

const STYLE = 256;
const RATE = 24000;

// Everything is served by the app itself, from public/voice (npm run voice). The words of the text,
// and how each is said, come from the app's word splitter.
export async function loadKokoro(splitter: () => Promise<(text: string) => Spoken[]>): Promise<Synthesize> {
  const [ort, split, styles] = await Promise.all([
    import("onnxruntime-web"),
    splitter(),
    fetch(`${location.origin}/voice/jf_gongitsune.bin`).then(async (response) => {
      if (!response.ok) throw new Error(`The voice could not be read: ${response.status}`);
      return new Float32Array(await response.arrayBuffer());
    }),
  ]);
  const session = await ort.InferenceSession.create(`${location.origin}/voice/kokoro.onnx`);

  return async (text) => {
    const sounds = sentenceSounds(split(text));
    if (!sounds) throw new Error(`Nothing to say in "${text}"`);
    const said: Float32Array[] = [];
    for (const part of parts(sounds)) {
      const ids = soundIds(part);
      // The voice has a style for each length of text.
      const at = Math.min(ids.length - 2, styles.length / STYLE - 1) * STYLE;
      const { waveform } = await session.run({
        input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
        style: new ort.Tensor("float32", styles.slice(at, at + STYLE), [1, STYLE]),
        speed: new ort.Tensor("float32", new Float32Array([1]), [1]),
      });
      said.push(waveform!.data as Float32Array);
    }
    const all = new Float32Array(said.reduce((n, s) => n + s.length, 0));
    said.reduce((at, s) => (all.set(s, at), at + s.length), 0);
    return wav(all, RATE);
  };
}
