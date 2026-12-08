# kana-lens

Reads Japanese text, typed or scanned with the camera, and shows each word with its script (hiragana, katakana, kanji), romaji, English meaning and grammar notes, plus a translation of the whole text.

Still in development: the Android app has not been tried on a phone yet. See [PLAN.md](PLAN.md).

## Setup

Run `npm install`, then `npm run dictionary` and `npm run model` once to download the data. `npm run dev` starts the app and `npm test` runs the tests. The translation model ([opus-mt-ja-en](https://huggingface.co/Xenova/opus-mt-ja-en), about 115 MB) and the photo reader's files are served by the app itself.

## Android

`npm run android` copies the app into `android/`; open that folder in Android Studio to run it. On the phone, Google ML Kit reads photos and translates.

## Dictionary

Meanings come from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html), property of the Electronic Dictionary Research and Development Group, used under the [Group's licence](https://www.edrdg.org/edrdg/licence.html). JSON files by [jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
