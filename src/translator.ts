import { loadOnce } from "./load-once";
import { hasJapanese } from "./script";
import { workerCalls, type WorkerLike } from "./worker-calls";

export type { WorkerLike } from "./worker-calls";

export type Translate = ((text: string) => Promise<string>) & {
  // The translation, when every sentence of the text was translated before; it can be shown without waiting.
  known?: (text: string) => string | undefined;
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
    for (const sentence of sentences(text)) results.push(needed(sentence) ? await translated(sentence, translateOne) : sentence);
    return results.join(" ");
  };
  translate.known = (text) => {
    const results: string[] = [];
    for (const sentence of sentences(text)) {
      const answer = needed(sentence) ? known.get(sentence)?.answer : sentence;
      if (answer === undefined) return undefined;
      results.push(answer);
    }
    return results.join(" ");
  };
  return translate;
}

// The model runs in a worker, so that typing and the cards never freeze.
export function workerTranslator(create: () => WorkerLike): Translate {
  const call = workerCalls<{ text: string }, string>(create);
  return (text) => call({ text });
}
