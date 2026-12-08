# kana-lens

Reads Japanese text, typed or scanned with the camera, and shows each word with its script (hiragana, katakana, kanji), romaji, English meaning and grammar notes, plus a translation of the whole text.

Still in development: the Android app has not been tried on a phone yet. See [PLAN.md](PLAN.md).

## Setup

Run `npm install`, then `npm run dictionary` and `npm run model` once to download the data. `npm run dev` starts the app and `npm test` runs the tests. The translation model ([opus-mt-ja-en](https://huggingface.co/Xenova/opus-mt-ja-en), about 115 MB) and the photo reader's files are served by the app itself.

## Pronunciation

The listen buttons use the system's Japanese voice. For a far more natural voice, install and open [VOICEVOX](https://voicevox.hiroshiba.jp/) before starting the app; it is found at `localhost:50021` and used instead. The voice used is named at the bottom of the page, as its terms ask.

## Android

`npm run android` copies the app into `android/`; open that folder in Android Studio to run it. On the phone, Google ML Kit reads photos and translates.

## Dictionary

Word meanings come from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) and kanji details from [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), both property of the Electronic Dictionary Research and Development Group, used under the Group's [licence](https://www.edrdg.org/edrdg/licence.html). JSON files by [jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
