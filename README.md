<p align="center">
  <img src="docs/banner.png" alt="仮名レンズ, kana lens" width="640">
</p>

<p align="center">
  <a href="https://github.com/Alihanesentas/kana-lens/releases/latest"><img src="https://img.shields.io/github/v/release/Alihanesentas/kana-lens?label=android&color=d9604c" alt="Latest release"></a>
  <a href="https://github.com/Alihanesentas/kana-lens/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/Alihanesentas/kana-lens/test.yml?branch=main&label=tests" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Alihanesentas/kana-lens?color=928e86" alt="Licence: GPL-3.0"></a>
</p>

kana-lens reads Japanese for people who are learning it. Point the phone's camera at a sign, a menu or a page, or type a sentence, and the app takes it apart: readings over the kanji, the phrases and what each one does in the sentence, every word with its meaning and grammar, and the kanji drawn stroke by stroke. It runs on the phone, without an account, and keeps what you save on the device.

<table>
  <tr>
    <td><img src="docs/screenshots/sentence.png" alt="A sentence with furigana, its phrases and their roles, the share of each script, and an English translation" width="200"></td>
    <td><img src="docs/screenshots/card.png" alt="The card of 喫茶店 opened to its three kanji, each with meaning, readings and numbered strokes" width="200"></td>
    <td><img src="docs/screenshots/verb.png" alt="The card of 食べる with its dictionary, polite, negative, past and te forms" width="200"></td>
    <td><img src="docs/screenshots/kana.png" alt="The start screen with recent texts and the hiragana chart" width="200"></td>
  </tr>
  <tr>
    <td align="center">The sentence</td>
    <td align="center">Kanji and strokes</td>
    <td align="center">Verb forms</td>
    <td align="center">Kana chart</td>
  </tr>
</table>

## What it does

- **Reads text from the camera as you point it.** Each Japanese text in view gets a numbered box and its own row of cards; English and other writing is left out. On the phone, Android shows the camera and Google ML Kit reads it as it runs; in the browser, Tesseract does it.
- **Shows the whole sentence** with furigana, romaji, a translation into English, and how much of it is kanji, hiragana and katakana.
- **Cuts the sentence into phrases** and names the role of each one: topic, subject, object, place, time, predicate and so on.
- **Explains every word**: its reading, meaning from JMdict, word class, and what a particle or ending does there.
- **Opens a word** to the forms of a verb or adjective and to each kanji and kana it is written with: meanings, readings, school grade, frequency, romaji and an animated stroke order.
- **Turns English and Turkish into Japanese** with [DeepL](https://www.deepl.com/pro-api), then reads the Japanese the same way. This needs the internet and your own DeepL API key; the free plan gives 500,000 characters a month.
- **Speaks** words and sentences with a Japanese voice that comes with the app ([Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), its jf_gongitsune voice), the same on every phone and without a network. In the browser, VOICEVOX is used instead when it runs.
- **Finds Japanese words for English and Turkish ones** in the dictionary, also when they are spelled a little wrong.
- **Keeps your words**: save them from any card and review them as flashcards; a word you know comes back after a day, then three, then a week and longer. Export them to Anki, or back them up to a file and restore them on another phone. Recent texts are kept too.
- **Has a kana chart** for learning hiragana and katakana, with sound.

## How it works

```mermaid
flowchart LR
    camera["Camera or photo"] --> ocr["Text recognition<br/>ML Kit · Tesseract"]
    typed["Typed text"] --> split
    other["English or Turkish"] --> into["Translation into Japanese<br/>DeepL, online"] --> split
    ocr --> split["Word splitter<br/>kuromoji"]
    split --> words["Words and phrases<br/>readings, roles, grammar"]
    words --> dict["Dictionaries<br/>JMdict · KANJIDIC2 · KanjiVG"]
    split --> out["Translation into English<br/>ML Kit · FuguMT"]
    dict --> cards["Sentence and word cards"]
    out --> cards
```

Everything runs on the device except turning English and Turkish into Japanese, which DeepL does: what you type there is sent to DeepL with your key. The small translation models that fit on a phone lost too much of what was meant; that work is kept on the `offline-translation` branch. On Android the only downloads after installing are ML Kit's language models, the first time a Japanese text is translated.

## Download

The Android app is on the [releases page](https://github.com/Alihanesentas/kana-lens/releases). Download the `.apk` file on the phone and open it; Android asks once to allow installing apps from your browser or file manager. It needs Android 7 or newer. It is not on Google Play.

The project is young: see [PLAN.md](PLAN.md) for what is done and what is next.

## Build it yourself

You need Node.js 22 or newer, and [ffmpeg](https://ffmpeg.org) with libopus for the recorded words.

```sh
npm install
npm run dictionary   # JMdict and KANJIDIC2
npm run strokes      # KanjiVG stroke order
npm run model        # translation model (about 145 MB) and photo reader, for the browser
npm run voice        # the Japanese voice (about 180 MB), and its recordings of the common words
npm run dev          # opens the app in the browser
npm test
```

**Android.** `npm run android` copies the app into `android/`. Open that folder in Android Studio, or run `./gradlew assembleDebug` inside it with JDK 21. On the phone, ML Kit reads the camera and translates Japanese, so the browser model is left out of the app. In the browser, requests to DeepL go through the Vite server, as DeepL does not answer a web page directly.

**Recorded words.** `npm run voice` also records the dictionary's common words with the voice, into `public/voice/words`, so they play at once: on a slow phone the voice takes a few seconds for a word. This takes a while the first time; words already recorded are kept.

**Other voice.** The listen buttons use the voice that comes with the app. For a more natural one in the browser, install and open [VOICEVOX](https://voicevox.hiroshiba.jp/) before starting the app in the browser; it is found at `localhost:50021` and used instead. The voice used is named at the bottom of the page, as its terms ask.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how the project is set up and tested, and the [issues](https://github.com/Alihanesentas/kana-lens/issues) for what is open.

## Licence

The code is released under the [GNU General Public License v3.0](LICENSE) or any later version: you may use, change and share it, and anything you share that is built on it must stay open under the same terms.

The data and libraries it uses keep their own licences. The app thanks the people behind them at the bottom of its page.

| What | Used for | Licence |
| --- | --- | --- |
| [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) and [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), Electronic Dictionary Research and Development Group, as JSON by [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | Word meanings, kanji details | [EDRDG licence](https://www.edrdg.org/edrdg/licence.html) (CC BY-SA 4.0) |
| [KanjiVG](https://kanjivg.tagaini.net), Ulrich Apel | Stroke order, and the か of the logo | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [kuromoji.js](https://github.com/takuyaa/kuromoji.js) with [mecab-ipadic](https://taku910.github.io/mecab/) | Word splitter and its dictionary | Apache-2.0; IPADIC under its own licence, see kuromoji's [NOTICE](https://github.com/takuyaa/kuromoji.js/blob/master/NOTICE.md) |
| [FuguMT ja-en](https://huggingface.co/staka/fugumt-ja-en) by staka, as [ONNX](https://huggingface.co/Kadonox/fugumt-ja-en-onnx) by Kadonox, run with [Transformers.js](https://github.com/huggingface/transformers.js) | Translation in the browser | CC BY-SA 4.0; Transformers.js Apache-2.0 |
| [Tesseract.js](https://github.com/naptha/tesseract.js) and its Japanese data | Reading photos in the browser | Apache-2.0 |
| [Google ML Kit](https://developers.google.com/ml-kit), with [CameraX](https://developer.android.com/media/camera/camerax) | Reading the camera and translating Japanese on Android | [ML Kit terms](https://developers.google.com/ml-kit/terms); CameraX Apache-2.0 |
| [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) as [uint8 ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) with the jf_gongitsune voice, run by [ONNX Runtime](https://onnxruntime.ai); its Japanese sounds follow [misaki](https://github.com/hexgrad/misaki) | The Japanese voice | Apache-2.0; misaki MIT; ONNX Runtime MIT |
| [DeepL API](https://www.deepl.com/pro-api) | English and Turkish into Japanese, online, with your own key | [DeepL terms](https://www.deepl.com/pro-license) |
| [Capacitor](https://capacitorjs.com) | The Android app | MIT |
