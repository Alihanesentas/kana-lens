export type Translate = (text: string) => Promise<string>;

export type WorkerLike = {
  postMessage: (message: { id: number; text: string }) => void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

// The model is made for single sentences and may drop the rest of a longer text.
const sentences = (text: string) => text.match(/[^。！？!?\n]+[。！？!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];

// Given numbers or English, the model makes things up.
const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

// `needed` picks the sentences worth sending; by default, those with Japanese in them.
export function createTranslator(load: () => Promise<Translate>, needed = (sentence: string) => JAPANESE.test(sentence)): Translate {
  let model: Promise<Translate> | undefined;
  return async (text) => {
    model ??= load().catch((error) => {
      model = undefined;
      throw error;
    });
    const translate = await model;
    const results: string[] = [];
    for (const sentence of sentences(text)) results.push(needed(sentence) ? await translate(sentence) : sentence);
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
