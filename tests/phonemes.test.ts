import { beforeAll, describe, expect, test } from "vitest";
import { sentenceSounds, wordSounds } from "../src/phonemes";
import { MAX_SOUNDS, parts, soundIds, wav } from "../src/voice";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const sounds = (text: string) => sentenceSounds(split(text));

describe("the sounds of a word", () => {
  test("are those of its kana", () => {
    expect(wordSounds("ネコ")).toBe("neko");
    expect(wordSounds("たべる")).toBe("tabeɾɯ");
  });

  test("join a kana with the small one after it", () => {
    expect(wordSounds("キョー")).toBe("kʲoː");
    expect(wordSounds("ティッシュ")).toBe("tʲiʔɕɨ");
    expect(wordSounds("ファイル")).toBe("ɸaiɾɯ");
  });

  test("say ん like the sound after it", () => {
    expect(wordSounds("コンビニ")).toBe("kombʲiɲi");
    expect(wordSounds("シンカンセン")).toBe("ɕiŋkaɴseɴ");
    expect(wordSounds("アンナイ")).toBe("annai");
  });

  test("draw out long vowels, but not the last う of a verb", () => {
    expect(wordSounds("センセイ")).toBe("seɴseː");
    expect(wordSounds("アタラシイ")).toBe("ataɾaɕiː");
    expect(wordSounds("トウキョウ")).toBe("toːkʲoː");
    expect(wordSounds("オモウ", true)).toBe("omoɯ");
  });

  test("of a small kana alone, as in the kana chart, are its own", () => {
    expect(wordSounds("ゃ")).toBe("ja");
  });
});

describe("the sounds of a sentence", () => {
  test("are written as misaki writes them, for the voice it trained", () => {
    expect(sounds("駅はどこですか")).toBe("ekʲi βa doko desɨ ka");
    expect(sounds("ありがとうございます")).toBe("aɾʲiɡatoː ɡoʣaimasɨ");
    expect(sounds("写真を撮ってもいいですか")).toBe("ɕaɕiɴ o toʔte mo iː desɨ ka");
    expect(sounds("お手洗いはどこですか")).toBe("oteaɾai βa doko desɨ ka");
    expect(sounds("コーヒーをください。")).toBe("koːçiː o kɯdasai.");
    expect(sounds("昨日、友達と映画を見ました。")).toBe("kʲinoː, tomodaʨi to eːɡa o mʲimaɕita.");
  });

  test("say 何 as なん before です", () => {
    expect(sounds("これは何ですか？")).toBe("koɾe βa naɴ desɨ ka?");
  });

  test("hold a small tsu against the sound after it", () => {
    expect(sounds("切符売り場")).toBe("kʲiʔpɯ ɯɾʲiba");
  });

  test("are empty for text with nothing Japanese to say", () => {
    expect(sounds("")).toBe("");
  });
});

describe("what the voice is given", () => {
  test("is the model's number for each sound, between two zeros", () => {
    expect(soundIds("neko")).toEqual([0, 56, 47, 53, 57, 0]);
    expect(soundIds("a b")).toEqual([0, 43, 16, 44, 0]);
  });

  test("leaves out sounds the model has no number for", () => {
    expect(soundIds("a«b")).toEqual([0, 43, 44, 0]);
  });

  test("is cut between words when the text is too long for the model", () => {
    const long = Array.from({ length: 200 }, () => "neko").join(" ");
    const cut = parts(long);
    expect(cut.length).toBeGreaterThan(1);
    expect(cut.every((p) => p.length <= MAX_SOUNDS)).toBe(true);
    expect(cut.join(" ")).toBe(long);
    expect(parts("neko")).toEqual(["neko"]);
  });
});

test("the sound made is a 16-bit WAV file", async () => {
  const file = new Uint8Array(await wav(new Float32Array([0, 1, -1]), 24000).arrayBuffer());
  const view = new DataView(file.buffer);
  expect(new TextDecoder().decode(file.slice(0, 4))).toBe("RIFF");
  expect(view.getUint32(24, true)).toBe(24000);
  expect(view.getUint32(40, true)).toBe(6);
  expect([view.getInt16(44, true), view.getInt16(46, true), view.getInt16(48, true)]).toEqual([0, 32767, -32767]);
});
