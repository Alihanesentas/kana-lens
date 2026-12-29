import kuromoji from "kuromoji";
import DictionaryLoader from "kuromoji/src/loader/DictionaryLoader";
import KuromojiTokenizer, { type SplitterParts } from "kuromoji/src/Tokenizer";
import type { Entry } from "./dictionary";
import type { ReadFile } from "./dictionary-file";
import { comeForms, everydayReadings } from "./everyday-readings";
import { grammarNote } from "./grammar";
import { joinCounted } from "./how-many";
import { asWritten, offerKana } from "./kana-sentences";
import { inContext } from "./meanings-in-context";
import { joinNumbers, type NumberToken } from "./number-words";
import { toRomaji } from "./romaji";
import { asUsual } from "./usual-words";

// `meaning` is there for a number with its counter, which no dictionary lists, and for a verb that means something of its own with its noun. `pronunciation` is how the word is said, with long vowels as ー (センセー for 先生); the voice reads it. `mark` is the punctuation after the word, once it has been left out.
export type Word = { surface: string; base: string; reading: string; romaji: string; pos: string; detail?: string; conjugation?: string; spoken?: string; pronunciation?: string; notes?: string[]; meaning?: string; mark?: string };

type Token = NumberToken & { notes?: string[] };

function toWord(token: Token): Word {
  const surface = token.surface_form;
  const base = token.basic_form === "*" ? surface : token.basic_form;
  // Words missing from the dictionary have no reading.
  const reading = token.reading ?? surface;

  // は and へ sound like wa and e as particles and in greetings such as こんにちは.
  let spoken = reading;
  const last = token.pronunciation?.at(-1);
  if ((reading.endsWith("ハ") && last === "ワ") || (reading.endsWith("ヘ") && last === "エ")) {
    spoken = reading.slice(0, -1) + last;
  }

  const conjugation = token.conjugated_type === "*" ? undefined : token.conjugated_type;
  const pronunciation = token.pronunciation ?? reading;
  return { surface, base, reading, romaji: toRomaji(spoken), spoken, pronunciation, pos: token.pos, detail: token.pos_detail_1, conjugation, notes: token.notes, ...(token.meaning && { meaning: token.meaning }) };
}

// A verb or adjective cut after a small tsu (行っ + た) is one spoken word.
function joinCutWords(tokens: Token[]): Token[] {
  const joined: Token[] = [];
  for (const raw of everydayReadings(comeForms(tokens))) {
    const note = grammarNote(raw);
    const token: Token = { ...raw, notes: note ? [note] : [] };
    const last = joined.at(-1);
    if (last?.reading?.endsWith("ッ") && ["動詞", "形容詞", "助動詞"].includes(last.pos)) {
      joined[joined.length - 1] = {
        ...last,
        surface_form: last.surface_form + token.surface_form,
        reading: last.reading + (token.reading ?? token.surface_form),
        pronunciation: (last.pronunciation ?? last.reading) + (token.pronunciation ?? token.reading ?? token.surface_form),
        notes: [...(last.notes ?? []), ...(token.notes ?? [])],
      };
    } else {
      joined.push(token);
    }
  }
  return joined;
}

type Tokenizer = kuromoji.Tokenizer<kuromoji.IpadicFeatures>;

// kuromoji's own loader, with the file reading done by `read`.
function buildWith(dicPath: string, read: ReadFile, done: (error: unknown, tokenizer?: Tokenizer) => void) {
  const loader = new DictionaryLoader(dicPath);
  loader.loadArrayBuffer = (path, callback) => void read(path).then((data) => callback(null, data), (error) => callback(error, null));
  loader.load((error, dictionaries) => (error ? done(error) : done(null, new KuromojiTokenizer(dictionaries))));
}

// `learn` gives it the words of the dictionary, to tell the nouns of a sentence written in kana alone.
export type Splitter = ((text: string) => Word[]) & { learn: (entries: Entry[]) => void };

// Without `read`, kuromoji fetches the files itself.
export function loadWordSplitter(dicPath: string, read?: ReadFile): Promise<Splitter> {
  return new Promise((resolve, reject) => {
    const done = (error: unknown, tokenizer?: Tokenizer) => {
      if (error || !tokenizer) return reject(error);
      const split = (text: string) => {
        const tokens = joinNumbers(text, asUsual(joinCounted(asWritten(text, tokenizer.tokenize(text))))).filter((t) => t.surface_form.trim() !== "");
        return inContext(joinCutWords(tokens).map(toWord));
      };
      resolve(Object.assign(split, { learn: (entries: Entry[]) => offerKana(tokenizer as Tokenizer & SplitterParts, entries) }));
    };
    if (read) buildWith(dicPath, read, done);
    else kuromoji.builder({ dicPath }).build(done);
  });
}
