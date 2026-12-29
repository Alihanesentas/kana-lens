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
  // Its parts that kana-sentences.ts adds words to.
  type LatticeNode = { name: number; cost: number; start_pos: number; length: number; left_id: number; right_id: number; type: string; surface_form: string };
  export type Lattice = { append: (node: object) => void; nodes_end_at: (LatticeNode[] | undefined)[] };
  type WordList = {
    target_map: Record<number, (string | number)[]>;
    dictionary: { getShort: (place: number) => number };
    getFeatures: (id: string) => string;
  };
  export type SplitterParts = {
    viterbi_builder: { trie: { lookup: (word: string) => number } };
    token_info_dictionary: WordList;
    unknown_dictionary: WordList;
    getLattice: (text: string) => Lattice;
  };
  const KuromojiTokenizer: new (dictionaries: unknown) => Tokenizer<IpadicFeatures> & SplitterParts;
  export default KuromojiTokenizer;
}

declare module "kuromoji/src/viterbi/ViterbiNode" {
  const ViterbiNode: new (id: number, cost: number, start: number, length: number, type: string, left: number, right: number, surface: string) => object;
  export default ViterbiNode;
}
