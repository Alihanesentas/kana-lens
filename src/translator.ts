import { loadOnce } from "./load-once";
import { hasJapanese } from "./script";

export type Translate = (text: string) => Promise<string>;

export type WorkerLike = {
  postMessage: (message: { id: number; text: string }) => void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

// How many translated sentences are kept.
const REMEMBERED = 500;

// The model is made for single sentences and may drop the rest of a longer text.
const sentences = (text: string) => text.match(/[^。！？!?\n]+[。！？!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];

// `needed` picks the sentences worth sending; by default, those with Japanese in them,
// as given numbers or English the model makes things up.
export function createTranslator(load: () => Promise<Translate>, needed = hasJapanese): Translate {
  const model = loadOnce(load);
  // The sentences translated so far, the oldest first. The live camera shows the same signs again
  // and again, and a line typed on keeps its first sentences; these need no second translation.
  const known = new Map<string, Promise<string>>();

  function translated(sentence: string, translate: Translate) {
    let result = known.get(sentence);
    if (result) {
      known.delete(sentence);
    } else {
      result = translate(sentence);
      result.catch(() => known.get(sentence) === result && known.delete(sentence));
    }
    known.set(sentence, result);
    if (known.size > REMEMBERED) known.delete(known.keys().next().value!);
    return result;
  }

  return async (text) => {
    const translate = await model();
    const results: string[] = [];
    for (const sentence of sentences(text)) results.push(needed(sentence) ? await translated(sentence, translate) : sentence);
    return results.join(" ");
  };
}

// The model runs in a worker, so that typing and the cards never freeze.
export function workerTranslator(create: () => WorkerLike): Translate {
  let worker: WorkerLike | undefined;
  let nextId = 0;
  const waiting = new Map<number, { resolve: (result: string) => void; reject: (error: Error) => void }>();

  function start(): WorkerLike {
    const created = create();
    created.onmessage = ({ data }) => {
      const request = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) request?.reject(new Error(data.error));
      else request?.resolve(data.result);
    };
    created.onerror = (event) => {
      for (const request of waiting.values()) request.reject(new Error(event.message));
      waiting.clear();
      worker = undefined;
    };
    return created;
  }

  return (text) =>
    new Promise((resolve, reject) => {
      worker ??= start();
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, text });
    });
}
