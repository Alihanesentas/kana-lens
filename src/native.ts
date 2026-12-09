// The Android app reads and translates with Google ML Kit, on the phone itself.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Language, Translation } from "@capacitor-mlkit/translation";
import type { LiveText as LiveTextPlugin } from "./scanner";
import type { Speak } from "./speech";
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

type Voice = { speak: (options: { text: string }) => Promise<void> };

// The phone's own text-to-speech, through JapaneseVoicePlugin.java. `missing` is called when it has no Japanese voice.
export function nativeSpeech(voice: Voice, missing: () => void): Speak {
  return (text) =>
    void voice.speak({ text }).catch((error: { code?: string }) => {
      if (error?.code === "NO_VOICE") missing();
      else console.error(error);
    });
}

export const JapaneseVoice = registerPlugin<Voice & { install: () => Promise<void> }>("JapaneseVoice");

export const LiveText = registerPlugin<LiveTextPlugin>("LiveText");

export const isNative = () => Capacitor.isNativePlatform();
export const translateWithMlKit = (from?: Language, to?: Language) => nativeTranslator(Translation, from, to);
export { Language };
