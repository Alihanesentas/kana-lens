import kuromoji from "kuromoji";
import { toRomaji } from "./romaji";

export type Word = { surface: string; base: string; reading: string; romaji: string; pos: string };

function toWord(token: kuromoji.IpadicFeatures): Word {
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

  return { surface, base, reading, romaji: toRomaji(spoken), pos: token.pos };
}

// A verb or adjective cut after a small tsu (行っ + た) is one spoken word.
function joinCutWords(tokens: kuromoji.IpadicFeatures[]): kuromoji.IpadicFeatures[] {
  const joined: kuromoji.IpadicFeatures[] = [];
  for (const token of tokens) {
    const last = joined.at(-1);
    if (last?.reading?.endsWith("ッ") && ["動詞", "形容詞", "助動詞"].includes(last.pos)) {
      joined[joined.length - 1] = {
        ...last,
        surface_form: last.surface_form + token.surface_form,
        reading: last.reading + (token.reading ?? token.surface_form),
        pronunciation: undefined,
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
