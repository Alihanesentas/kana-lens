# kana-lens

Reads Japanese text, typed or scanned with the camera. The text is shown with furigana, cut into phrases that name their role in the sentence (subject, object, topic, predicate…), and split into words. Each word gets its script (hiragana, katakana, kanji), romaji, English meaning, word class and grammar notes; a card opens to the forms of a verb or adjective and to the kanji the word is written with, each drawn stroke by stroke. A translation of the whole text and spoken pronunciation come with it. In the Android app, English or Turkish can be typed too: it is turned into Japanese, and the Japanese is read the same way.

Words can be saved, reviewed as flashcards and exported to Anki. Recent texts and saved words stay on the device. A kana chart is there for learning the two alphabets.

Still in development. See [PLAN.md](PLAN.md).

## Download

The Android app is on the [releases page](https://github.com/Alihanesentas/kana-lens/releases/latest). Download the `.apk` file on the phone and open it; Android asks once to allow installing apps from the browser or file manager. It needs Android 7 or newer.

## Setup

Run `npm install`, then `npm run dictionary`, `npm run strokes` and `npm run model` once to download the data. `npm run dev` starts the app and `npm test` runs the tests. The translation model ([opus-mt-ja-en](https://huggingface.co/Xenova/opus-mt-ja-en), about 115 MB) and the photo reader's files are served by the app itself.

## Stroke order

Run `npm run strokes` once to download the stroke order of each kanji. It comes from [KanjiVG](https://kanjivg.tagaini.net) by Ulrich Apel, under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

## Pronunciation

The listen buttons use the system's Japanese voice. For a far more natural voice, install and open [VOICEVOX](https://voicevox.hiroshiba.jp/) before starting the app; it is found at `localhost:50021` and used instead. The voice used is named at the bottom of the page, as its terms ask.

## Android

`npm run android` copies the app into `android/`; open that folder in Android Studio to run it. On the phone, Google ML Kit reads photos and translates.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bugs and ideas go in the [issues](https://github.com/Alihanesentas/kana-lens/issues).

## Licence

The code is released under the [GNU General Public License v3.0](LICENSE) or any later version. The dictionary and stroke order data keep their own licences, below.

## Dictionary

Word meanings come from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) and kanji details from [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), both property of the Electronic Dictionary Research and Development Group, used under the Group's [licence](https://www.edrdg.org/edrdg/licence.html). JSON files by [jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
