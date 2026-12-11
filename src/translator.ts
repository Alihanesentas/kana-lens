import { loadOnce } from "./load-once";
import type { Loading } from "./model-loading";
import { hasJapanese } from "./script";
import { workerCalls, type WorkerLike } from "./worker-calls";

export type { WorkerLike } from "./worker-calls";

export type Translate = ((text: string) => Promise<string>) & {
  // The translation, when every sentence of the text was translated before; it can be shown without waiting.
  known?: (text: string) => string | undefined;
  // Loads the model ahead, so the first sentence does not wait for it.
  load?: () => Promise<unknown>;
};


// How many translated sentences are kept.
const REMEMBERED = 500;

// The model is made for single sentences and may drop the rest of a longer text.
const sentences = (text: string) => text.match(/[^。！？!?\n]+[。！？!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];

// `needed` picks the sentences worth sending; by default, those with Japanese in them,
// as given numbers or English the model makes things up. `split` cuts the text into sentences and
// `join` puts their translations together again: with a space in English, with nothing in Japanese.
type Options = { needed?: (sentence: string) => boolean; split?: (text: string) => string[]; join?: string };

export function createTranslator(load: () => Promise<Translate>, { needed = hasJapanese, split = sentences, join = " " }: Options = {}): Translate {
  const model = loadOnce(load);
  // The sentences translated so far, the oldest first. The live camera shows the same signs again
  // and again, and a line typed on keeps its first sentences; these need no second translation.
  // `answer` is set once the translation has come.
  type Known = { result: Promise<string>; answer?: string };
  const known = new Map<string, Known>();

  function translated(sentence: string, translate: Translate) {
    let entry = known.get(sentence);
    if (entry) {
      known.delete(sentence);
    } else {
      const made: Known = { result: translate(sentence) };
      made.result.then(
        (answer) => void (made.answer = answer),
        () => known.get(sentence) === made && known.delete(sentence),
      );
      entry = made;
    }
    known.set(sentence, entry);
    if (known.size > REMEMBERED) known.delete(known.keys().next().value!);
    return entry.result;
  }

  const translate: Translate = async (text) => {
    const translateOne = await model();
    const results: string[] = [];
    for (const sentence of split(text)) results.push(needed(sentence) ? await translated(sentence, translateOne) : sentence);
    return results.join(join);
  };
  translate.known = (text) => {
    const results: string[] = [];
    for (const sentence of split(text)) {
      const answer = needed(sentence) ? known.get(sentence)?.answer : sentence;
      if (answer === undefined) return undefined;
      results.push(answer);
    }
    return results.join(join);
  };
  return translate;
}

// The models run in a worker, so that typing and the cards never freeze, even while one loads.
// The worker also says how far a model has loaded; `loading` hands that on, starting with the
// news so far, so a page that asks late still learns that a model is on its way.
export type Pair = "ja>en" | "en>ja";
export type LoadingNews = (listener: (loading: Loading | null) => void) => void;

export function translationWorker(create: () => WorkerLike): { between: (pair: Pair) => Translate; loading: LoadingNews } {
  let latest: Loading | null = null;
  const listeners = new Set<(loading: Loading | null) => void>();
  const tell = (loading: Loading | null) => {
    latest = loading;
    for (const listener of listeners) listener(loading);
  };
  const call = workerCalls<{ text: string; pair: Pair }, string>(create, (news) => {
    if ("loading" in news) tell(news.loading as Loading | null);
    // A worker that crashed while loading will not say it is done.
    if ("crashed" in news) tell(null);
  });
  return {
    between: (pair) => Object.assign((text: string) => call({ text, pair }), { load: () => call({ text: "", pair }) }),
    loading: (listener) => {
      listeners.add(listener);
      listener(latest);
    },
  };
}
