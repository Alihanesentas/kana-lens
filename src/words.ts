import kuromoji from "kuromoji";
import { grammarNote } from "./grammar";
import { toRomaji } from "./romaji";

export type Word = { surface: string; base: string; reading: string; romaji: string; pos: string; detail?: string; conjugation?: string; spoken?: string; notes?: string[] };

type Token = kuromoji.IpadicFeatures & { notes?: string[] };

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
  return { surface, base, reading, romaji: toRomaji(spoken), spoken, pos: token.pos, detail: token.pos_detail_1, conjugation, notes: token.notes };
}

// A verb or adjective cut after a small tsu (行っ + た) is one spoken word.
function joinCutWords(tokens: Token[]): Token[] {
  const joined: Token[] = [];
  for (const raw of tokens) {
    const note = grammarNote(raw);
    const token: Token = { ...raw, notes: note ? [note] : [] };
    const last = joined.at(-1);
    if (last?.reading?.endsWith("ッ") && ["動詞", "形容詞", "助動詞"].includes(last.pos)) {
      joined[joined.length - 1] = {
        ...last,
        surface_form: last.surface_form + token.surface_form,
        reading: last.reading + (token.reading ?? token.surface_form),
        pronunciation: undefined,
        notes: [...(last.notes ?? []), ...(token.notes ?? [])],
      };
    } else {
      joined.push(token);
    }
  }
  return joined;
}

export function loadWordSplitter(dicPath: string): Promise<(text: string) => Word[]> {
  return new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath }).build((error, tokenizer) => {
      if (error) reject(error);
      else {
        resolve((text) => {
          const tokens = tokenizer.tokenize(text).filter((t) => t.surface_form.trim() !== "");
          return joinCutWords(tokens).map(toWord);
        });
      }
    });
  });
}
