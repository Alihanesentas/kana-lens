# Contributing

Bug reports, ideas and pull requests are welcome. For anything larger than a small fix, open an issue first so we can agree on the approach before you spend time on it.

## Setup

You need Node.js 22 or newer.

```sh
npm install
npm run dictionary   # JMdict and KANJIDIC2
npm run strokes      # KanjiVG stroke order
npm run model        # translation model and photo reader, for the browser
npm run dev
```

The downloaded data is not kept in git. Tests do not need it.

For the Android app you also need Android Studio (or the Android SDK and JDK 21). `npm run android` copies the web app into `android/`, then build it from Android Studio or with `./gradlew assembleDebug` inside `android/`.

## How changes are made

The project is written test first:

1. Write a test that fails.
2. Write the least code that makes it pass.
3. Clean up, then commit.

Run `npm test` before opening a pull request, and `npm run build` to check the types. Both also run on every pull request.

Code, comments, tests and commit messages are in English. Commit subjects are short and say what the change does: "Add a kana chart", "Keep saved words on the device".

## Dictionary data

Word meanings, kanji details and stroke order come from JMdict, KANJIDIC2 and KanjiVG, which have their own licences (see the README). Corrections to their content belong upstream, not in this repository.

## Licence

By contributing you agree that your work is released under the [GPL-3.0](LICENSE), like the rest of the project.
