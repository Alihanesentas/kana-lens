import { startApp } from "./app";
import { createDictionary, type Entry } from "./dictionary";
import { credits } from "./credits";
import { dictionaryFiles } from "./dictionary-file";
import { createKanjiLookup } from "./kanji";
import { strokeLoader } from "./strokes";
import { isNative, LiveText, postNatively, runVoiceOnPhone, saveWithAndroid, translateWithMlKit } from "./native";
import { deepl, postThroughServer } from "./deepl";
import { readWithTesseract } from "./ocr";
import { createReverseDictionary } from "./reverse";
import { nativeSource } from "./scanner";
import { audioPlayer, findVoicevox, voicevoxSpeech, type Speak } from "./speech";
import { bundledVoice, loadKokoro, recordedWords } from "./voice";
import { workerCalls } from "./worker-calls";
import { loadOnce } from "./load-once";
import { workerTranslator } from "./translator";
import { loadWordSplitter } from "./words";
import "./style.css";

// On Android, ML Kit reads and translates Japanese; the browser uses the model we serve.
const native = isNative();
const translate = native
  ? translateWithMlKit()
  : workerTranslator(() => new Worker(new URL("./translate-worker.ts", import.meta.url), { type: "module" }));
// On Android the phone shows and reads the camera itself; the browser reads its pictures with Tesseract.
const live = native ? nativeSource(LiveText) : undefined;
const readPhoto = native ? undefined : readWithTesseract;
// DeepL turns English and Turkish into Japanese, with the key each person pastes into the app.
const KEY = "deepl-key";
const translationKey = { get: () => localStorage.getItem(KEY) ?? undefined, set: (key: string) => localStorage.setItem(KEY, key) };
const post = native ? postNatively : postThroughServer;
const toJapanese = { en: deepl(post, translationKey.get, "EN", "JA"), tr: deepl(post, translationKey.get, "TR", "JA") };
const toEnglish = deepl(post, translationKey.get, "TR", "EN-US");
// A version of the app tried on the phone downloaded translation models of its own (see the
// offline-translation branch); their 265 MB are given back. This can go once no phone has them.
if (native && "caches" in window) void caches.delete("transformers-cache");

// The voice that comes with the app speaks everywhere. In the browser VOICEVOX speaks instead
// when it runs on this computer, as it sounds more natural still.
const VOICEVOX = "http://localhost:50021";
const player = audioPlayer();
const voiceNote = document.createElement("p");
voiceNote.className = "notice";
voiceNote.setAttribute("role", "status");
voiceNote.hidden = true;
document.body.append(voiceNote);
const thanks = credits();
document.body.append(thanks);
const note = (text: string) => {
  voiceNote.textContent = text;
  voiceNote.hidden = !text;
};
// The word splitter is shared: the app shows the words, the voice reads how each is said.
const splitter = loadOnce(() => loadWordSplitter("/dict", dictionaryFiles((url) => fetch(url))));
// On Android the phone's own ONNX runtime runs the voice; the browser runs it in a worker.
const voiceWorker = workerCalls<{ parts: number[][] }, Float32Array>(
  () => new Worker(new URL("./voice-worker.ts", import.meta.url), { type: "module" }),
);
const runVoice = native ? runVoiceOnPhone : (parts: number[][]) => voiceWorker({ parts });
const bundled = bundledVoice({
  load: () => loadKokoro(splitter, runVoice, recordedWords("/voice/words")),
  player,
  loading: (busy) => note(busy ? "Loading the voice…" : ""),
  failed: () => {
    note("The voice could not be loaded.");
    setTimeout(() => note(""), 4000);
  },
});
const voicevox = native ? Promise.resolve(undefined) : findVoicevox(VOICEVOX);
let speakWithVoicevox: Speak | undefined;
voicevox.then((voice) => {
  if (!voice) return;
  speakWithVoicevox = voicevoxSpeech({ url: VOICEVOX, speaker: voice.speaker, player, fallback: bundled });
  const credit = document.createElement("p");
  credit.className = "credit";
  credit.textContent = `Voice: VOICEVOX:${voice.name}`;
  thanks.prepend(credit);
});
const speak: Speak = (text) => void voicevox.then(() => (speakWithVoicevox ?? bundled)(text));
speak.prepare = (texts) => void voicevox.then(() => (speakWithVoicevox ?? bundled).prepare?.(texts));

// Loads the model while the page opens, so the first sentence does not wait for it.
translate("猫").catch(console.error);

startApp(document.querySelector<HTMLElement>("#app")!, async () => {
  const json = async (path: string) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} request failed: ${response.status}`);
    return response.json();
  };
  const [split, words, kanji] = await Promise.all([
    splitter(),
    json("/dictionary.json"),
    json("/kanji.json"),
  ]);
  const findKanji = createKanjiLookup(kanji);
  // Built on the first search, so that opening the app does not wait for it.
  let reverse: ((english: string) => Entry[]) | undefined;
  const find = (english: string) =>
    (reverse ??= createReverseDictionary(words, { frequency: (char) => findKanji(char)?.frequency }))(english);
  return { split, lookup: createDictionary(words), kanji: findKanji, strokes: strokeLoader("/strokes"), find };
}, { translate, toJapanese, toEnglish, translationKey, readPhoto, live, speak, store: localStorage, saveFile: native ? saveWithAndroid : undefined });
