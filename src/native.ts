// The Android app reads and translates with Google ML Kit, on the phone itself.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Language, Translation } from "@capacitor-mlkit/translation";
import type { LiveText as LiveTextPlugin } from "./scanner";
import { createTranslator, type Translate } from "./translator";

type Translator = {
  downloadModel: (options: { language: Language }) => Promise<void>;
  translate: (options: { text: string; sourceLanguage: Language; targetLanguage: Language }) => Promise<{ text: string }>;
};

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

export const LiveText = registerPlugin<LiveTextPlugin>("LiveText");

export const isNative = () => Capacitor.isNativePlatform();
export const translateWithMlKit = (from?: Language, to?: Language) => nativeTranslator(Translation, from, to);
export { Language };
