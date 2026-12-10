// Runs Kokoro for the voice (voice.ts), so the page does not freeze while a word is made.
// Everything is served by the app itself, from public/voice (npm run voice).
import { loadOnce } from "./load-once";

const STYLE = 256;

const model = loadOnce(async () => {
  const [ort, styles] = await Promise.all([
    import("onnxruntime-web"),
    fetch(`${location.origin}/voice/jf_gongitsune.bin`).then(async (response) => {
      if (!response.ok) throw new Error(`The voice could not be read: ${response.status}`);
      return new Float32Array(await response.arrayBuffer());
    }),
  ]);
  const session = await ort.InferenceSession.create(`${location.origin}/voice/kokoro-uint8.onnx`);
  return { ort, styles, session };
});

async function say(parts: number[][]): Promise<Float32Array> {
  const { ort, styles, session } = await model();
  const said: Float32Array[] = [];
  for (const ids of parts) {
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
  return all;
}

// One word at a time: the model cannot run two at once.
let queue = Promise.resolve();
self.onmessage = ({ data: { id, parts } }: MessageEvent<{ id: number; parts: number[][] }>) => {
  queue = queue.then(async () => {
    try {
      const result = await say(parts);
      self.postMessage({ id, result }, { transfer: [result.buffer] });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
};
