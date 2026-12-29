import { startApp } from "./app";
import { createDictionary, type Entry } from "./dictionary";
import { credits } from "./credits";
import { dictionaryFiles } from "./dictionary-file";
import { createKanjiLookup } from "./kanji";
import { strokeLoader } from "./strokes";
import { google } from "./google";
import { audioThroughServer, googleVoice } from "./google-voice";
import { audioOnPhone, isNative, LiveText, saveWithAndroid, translateWithMlKit } from "./native";
import { readWithTesseract } from "./ocr";
import { createReverseDictionary } from "./reverse";
import { compounds } from "./compounds";
import { restLoader } from "./rest-words";
import { nativeSource } from "./scanner";
import { audioPlayer, findVoicevox, rememberedSpeech, voicevoxSpeech, type Speak } from "./speech";
import { slowerAgain } from "./voice-speed";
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
// Google Translate turns English and Turkish into Japanese, with no key to ask for.
const toJapanese = { en: google("en", "ja"), tr: google("tr", "ja") };
const toEnglish = google("tr", "en");
// A version of the app asked for a DeepL key; one pasted there is not needed any more.
localStorage.removeItem("deepl-key");
// A version of the app tried on the phone downloaded translation models of its own (see the
// offline-translation branch); their 265 MB are given back. This can go once no phone has them.
if (native && "caches" in window) void caches.delete("transformers-cache");

// Google's voice speaks, over the internet. In the browser VOICEVOX speaks instead when it runs on
// this computer, as it sounds more natural still.
const VOICEVOX = "http://localhost:50021";
const player = audioPlayer(() => paced.rate());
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
const spoken = rememberedSpeech(googleVoice(native ? audioOnPhone : audioThroughServer), player, () => {
  note(navigator.onLine ? "The voice could not be reached. Try again in a moment." : "No internet connection: the voice needs one.");
  setTimeout(() => note(""), 4000);
});
// Each word is asked for only when it is to be heard, not ahead, so Google is not asked too often.
const online: Speak = (text) => spoken(text);
const voicevox = native ? Promise.resolve(undefined) : findVoicevox(VOICEVOX);
let speakWithVoicevox: Speak | undefined;
voicevox.then((voice) => {
  if (!voice) return;
  speakWithVoicevox = voicevoxSpeech({ url: VOICEVOX, speaker: voice.speaker, player, fallback: online });
  const credit = document.createElement("p");
  credit.className = "credit";
  credit.textContent = `Voice: VOICEVOX:${voice.name}`;
  thanks.prepend(credit);
});
const either: Speak = (text) => void voicevox.then(() => (speakWithVoicevox ?? online)(text));
either.prepare = (texts) => void voicevox.then(() => (speakWithVoicevox ?? online).prepare?.(texts));

const paced = slowerAgain(either);
const speak = paced.speak;

// Loads the model while the page opens, so the first sentence does not wait for it.
translate("猫").catch(console.error);

const shapes = async () => {
  const response = await fetch("/strokes/index.json");
  if (!response.ok) throw new Error(`Kanji shapes request failed: ${response.status}`);
  return response.json();
};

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
  split.learn(words);
  const findKanji = createKanjiLookup(kanji);
  // Built on the first search, so that opening the app does not wait for it.
  let reverse: ((english: string) => Entry[]) | undefined;
  const find = (english: string) =>
    (reverse ??= createReverseDictionary(words, { frequency: (char) => findKanji(char)?.frequency }))(english);
  const lookup = createDictionary(words);
  const rest = restLoader("/words", lookup, lookup.add);
  return { split, lookup, rest, compounds: compounds("/compounds"), kanji: findKanji, strokes: strokeLoader("/strokes"), find };
}, { translate, toJapanese, toEnglish, readPhoto, live, speak, shapes, store: localStorage, saveFile: native ? saveWithAndroid : undefined });
