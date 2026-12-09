// The parts of kuromoji used to load its dictionary through our own file reader.
declare module "kuromoji/src/loader/DictionaryLoader" {
  type Loaded = (error: unknown, data: ArrayBuffer | null) => void;
  export default class DictionaryLoader {
    constructor(dicPath: string);
    loadArrayBuffer: (path: string, callback: Loaded) => void;
    load(callback: (error: unknown, dictionaries: unknown) => void): void;
  }
}

declare module "kuromoji/src/Tokenizer" {
  import type { IpadicFeatures, Tokenizer } from "kuromoji";
  const KuromojiTokenizer: new (dictionaries: unknown) => Tokenizer<IpadicFeatures>;
  export default KuromojiTokenizer;
}
