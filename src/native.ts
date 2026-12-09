// The Android app reads and translates with Google ML Kit, on the phone itself.
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Script, TextRecognition } from "@capacitor-mlkit/text-recognition";
import { Language, Translation } from "@capacitor-mlkit/translation";
import type { ReadPhoto } from "./ocr";
import { createTranslator, type Translate } from "./translator";

type Files = {
  writeFile: (options: { path: string; data: string; directory: Directory }) => Promise<{ uri: string }>;
  deleteFile: (options: { path: string; directory: Directory }) => Promise<void>;
};
type Recognition = { processImage: (options: { path: string; script: Script }) => Promise<{ text: string }> };
type Translator = {
  downloadModel: (options: { language: Language }) => Promise<void>;
  translate: (options: { text: string; sourceLanguage: Language; targetLanguage: Language }) => Promise<{ text: string }>;
};

const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// ML Kit reads from a file, not from memory.
export function nativeReader(files: Files, recognition: Recognition): ReadPhoto {
  let count = 0;
  return async (photo) => {
    const file = { path: `photo-${count++}`, directory: Directory.Cache };
    const { uri } = await files.writeFile({ ...file, data: await base64(photo) });
    try {
      return (await recognition.processImage({ path: uri, script: Script.Japanese })).text;
    } finally {
      await files.deleteFile(file);
    }
  };
}

// English is built into ML Kit; any other language is downloaded the first time.
export function nativeTranslator(translation: Translator, from = Language.Japanese, to = Language.English): Translate {
  const models = [from, to].filter((language) => language !== Language.English);
  // Going out of Japanese, only the Japanese sentences need translating; going into it, all of them do.
  const needed = from === Language.Japanese ? undefined : () => true;
  return createTranslator(async () => {
    for (const language of models) await translation.downloadModel({ language });
    return async (text) => (await translation.translate({ text, sourceLanguage: from, targetLanguage: to })).text;
  }, needed);
}

export const isNative = () => Capacitor.isNativePlatform();
export const readWithMlKit = () => nativeReader(Filesystem, TextRecognition);
export const translateWithMlKit = (from?: Language, to?: Language) => nativeTranslator(Translation, from, to);
export { Language };
