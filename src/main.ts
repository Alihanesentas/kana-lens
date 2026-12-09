import { startApp } from "./app";
import { createDictionary, type Entry } from "./dictionary";
import { dictionaryFiles } from "./dictionary-file";
import { createKanjiLookup } from "./kanji";
import { strokeLoader } from "./strokes";
import { isNative, JapaneseVoice, Language, LiveText, nativeSpeech, translateWithMlKit } from "./native";
import { readWithTesseract } from "./ocr";
import { createReverseDictionary } from "./reverse";
import { nativeSource } from "./scanner";
import { audioPlayer, deviceSpeech, findVoicevox, voiceNotice, voicevoxSpeech, type Speak } from "./speech";
import { workerTranslator } from "./translator";
import { loadWordSplitter } from "./words";
import "./style.css";

// On Android, ML Kit does the reading and translating; the browser uses the models we serve.
const translate = isNative()
  ? translateWithMlKit()
  : workerTranslator(() => new Worker(new URL("./translate-worker.ts", import.meta.url), { type: "module" }));
// On Android the phone shows and reads the camera itself; the browser reads its pictures with Tesseract.
const live = isNative() ? nativeSource(LiveText) : undefined;
const readPhoto = isNative() ? undefined : readWithTesseract;
// Only ML Kit can turn English and Turkish into Japanese; the browser has no model small enough.
const toJapanese = isNative()
  ? { en: translateWithMlKit(Language.English, Language.Japanese), tr: translateWithMlKit(Language.Turkish, Language.Japanese) }
  : undefined;
const toEnglish = isNative() ? translateWithMlKit(Language.Turkish, Language.English) : undefined;

// On Android the phone's text-to-speech speaks. In the browser VOICEVOX does when it runs
// on this computer; otherwise the system voice does.
const VOICEVOX = "http://localhost:50021";
const systemVoice = deviceSpeech();
const voicevox = isNative() ? Promise.resolve(undefined) : findVoicevox(VOICEVOX);
const player = audioPlayer();
let speakWithVoicevox: Speak | undefined;
voicevox.then((voice) => {
  if (!voice) return;
  speakWithVoicevox = voicevoxSpeech({ url: VOICEVOX, speaker: voice.speaker, player, fallback: systemVoice });
  const credit = document.createElement("p");
  credit.className = "credit";
  credit.textContent = `Voice: VOICEVOX:${voice.name}`;
  document.body.append(credit);
});
const speak: Speak | undefined = isNative()
  ? nativeSpeech(JapaneseVoice, voiceNotice(() => JapaneseVoice.install()))
  : (text) => void voicevox.then(() => (speakWithVoicevox ?? systemVoice)?.(text));

// Loads the model while the page opens, so the first sentence does not wait for it.
translate("猫").catch(console.error);

startApp(document.querySelector<HTMLElement>("#app")!, async () => {
  const json = async (path: string) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} request failed: ${response.status}`);
    return response.json();
  };
  const [split, words, kanji] = await Promise.all([
    loadWordSplitter("/dict", dictionaryFiles((url) => fetch(url))),
    json("/dictionary.json"),
    json("/kanji.json"),
  ]);
  const findKanji = createKanjiLookup(kanji);
  // Built on the first search, so that opening the app does not wait for it.
  let reverse: ((english: string) => Entry[]) | undefined;
  const find = (english: string) =>
    (reverse ??= createReverseDictionary(words, { frequency: (char) => findKanji(char)?.frequency }))(english);
  return { split, lookup: createDictionary(words), kanji: findKanji, strokes: strokeLoader("/strokes"), find };
}, { translate, toJapanese, toEnglish, readPhoto, live, speak, store: localStorage });
