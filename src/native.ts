// The Android app reads and translates with Google ML Kit, on the phone itself.
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { SaveFile } from "./files";
import type { LiveText as LiveTextPlugin } from "./scanner";
import { createTranslator, type Translate } from "./translator";

type Translator = {
  downloadModel: (options: { language: Language }) => Promise<void>;
  translate: (options: { text: string; sourceLanguage: Language; targetLanguage: Language }) => Promise<{ text: string }>;
};

// The languages as ML Kit names them.
export const Language = { Japanese: "ja", English: "en", Turkish: "tr" } as const;
export type Language = (typeof Language)[keyof typeof Language];

// English is built into ML Kit; any other language is downloaded the first time.
export function nativeTranslator(translation: Translator, from: Language = Language.Japanese, to: Language = Language.English): Translate {
  const models = [from, to].filter((language) => language !== Language.English);
  // Going out of Japanese, only the Japanese sentences need translating; going into it, all of them do.
  const needed = from === Language.Japanese ? undefined : () => true;
  return createTranslator(async () => {
    for (const language of models) await translation.downloadModel({ language });
    return async (text) => (await translation.translate({ text, sourceLanguage: from, targetLanguage: to })).text;
  }, needed);
}

type FilePlugin = { save: (file: { name: string; text: string; type: string }) => Promise<void> };

// SaveFilePlugin.java: Android asks where to keep the file. Backing out of that is not a failure.
export function androidFiles(plugin: FilePlugin): SaveFile {
  return async (name, text, type) => {
    try {
      await plugin.save({ name, text, type });
    } catch (error) {
      if ((error as { code?: string }).code !== "CANCELLED") throw error;
    }
  };
}

export const LiveText = registerPlugin<LiveTextPlugin>("LiveText");
// TranslatePlugin.java, which keeps a translator open for each pair of languages.
const Translation = registerPlugin<Translator>("Translate");
export const saveWithAndroid = androidFiles(registerPlugin<FilePlugin>("SaveFile"));

export const isNative = () => Capacitor.isNativePlatform();
export const translateWithMlKit = (from?: Language, to?: Language) => nativeTranslator(Translation, from, to);
