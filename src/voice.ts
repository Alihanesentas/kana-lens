// The Japanese voice that comes with the app: Kokoro with its jf_gongitsune voice, run in a worker.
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
  let loaded = false;
  const ready = loadOnce(async () => {
    const synthesize = await load();
    loaded = true;
    return synthesize;
  });
  const speech = rememberedSpeech(async (text, signal) => (await ready())(text, signal), player, (_, error) => failed?.(error), keep);
  // Loading is shown only to someone waiting to hear a word, not while words are made ahead.
  const speak: Speak = (text) => {
    if (!loaded) {
      loading?.(true);
      const done = () => loading?.(false);
      ready().then(done, done);
    }
    speech(text);
  };
  speak.prepare = speech.prepare;
  return speak;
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

// Runs the model on the numbers of each part of a text and gives back the sound of all of them.
// The worker it runs in (voice-worker.ts) loads the model on its first call. The signal, where
// the runtime can stop, stops a word made ahead.
export type RunModel = (parts: number[][], signal?: AbortSignal) => Promise<Float32Array>;

const RATE = 24000;

// Common words recorded beforehand (npm run voice), found by how they are said: they play at once,
// where the model takes seconds on a slow phone.
export type Recorded = (sounds: string) => Promise<Blob | undefined>;

export function recordedWords(folder: string, fetch: (url: string) => Promise<Response> = globalThis.fetch): Recorded {
  const list = loadOnce(async (): Promise<Record<string, string | number>> => {
    const response = await fetch(`${folder}/index.json`);
    return response.ok ? response.json() : {};
  });
  return async (sounds) => {
    const file = (await list())[sounds];
    if (file === undefined) return undefined;
    const response = await fetch(`${folder}/${file}.ogg`);
    return response.ok ? new Blob([await response.arrayBuffer()], { type: "audio/ogg" }) : undefined;
  };
}

// The words of the text, and how each is said, come from the app's word splitter. Only the model
// runs in the worker: in the page, making a word took seconds in which the page froze.
export async function loadKokoro(
  splitter: () => Promise<(text: string) => Spoken[]>,
  run: RunModel,
  recorded: Recorded = async () => undefined,
): Promise<Synthesize> {
  const [split] = await Promise.all([splitter(), run([])]);
  return async (text, signal) => {
    const sounds = sentenceSounds(split(text));
    if (!sounds) throw new Error(`Nothing to say in "${text}"`);
    return (await recorded(sounds).catch(() => undefined)) ?? wav(await run(parts(sounds).map(soundIds), signal), RATE);
  };
}
