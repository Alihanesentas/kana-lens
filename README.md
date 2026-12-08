# kana-lens

An app idea: scan Japanese text with a phone camera and break each word down by script (hiragana, katakana, kanji), with its pronunciation and translation.

Status: in development. See [PLAN.md](PLAN.md). Run tests with `npm test`.

## Setup

Run `npm run dictionary` and `npm run model` once to download the data. The translation model ([opus-mt-ja-en](https://huggingface.co/Xenova/opus-mt-ja-en), about 115 MB) and the photo reader's files are served by the app itself.

## Android

`npm run android` copies the app into `android/`; open that folder in Android Studio to run it. On the phone, Google ML Kit reads photos and translates.

## Dictionary

Meanings come from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html), property of the Electronic Dictionary Research and Development Group, used under the [Group's licence](https://www.edrdg.org/edrdg/licence.html). JSON files by [jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
