import kuromoji from "kuromoji";
import { toRomaji } from "./romaji";

export type Word = { surface: string; base: string; reading: string; romaji: string };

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

  return { surface, base, reading, romaji: toRomaji(spoken) };
}

export function loadWordSplitter(dicPath: string): Promise<(text: string) => Word[]> {
  return new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath }).build((error, tokenizer) => {
      if (error) reject(error);
      else resolve((text) => tokenizer.tokenize(text).map(toWord));
    });
  });
}
