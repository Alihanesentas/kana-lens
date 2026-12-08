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

export function nativeTranslator(translation: Translator): Translate {
  return createTranslator(async () => {
    await translation.downloadModel({ language: Language.Japanese });
    return async (text) =>
      (await translation.translate({ text, sourceLanguage: Language.Japanese, targetLanguage: Language.English })).text;
  });
}

export const isNative = () => Capacitor.isNativePlatform();
export const readWithMlKit = () => nativeReader(Filesystem, TextRecognition);
export const translateWithMlKit = () => nativeTranslator(Translation);
