# Plan (TDD)

Cycle: write a failing test → write the least code that passes it → refactor → commit.

- [x] 0. Setup: TypeScript, Vite, Vitest
- [x] 1. Script detection: hiragana / katakana / kanji
- [x] 2. Group text by script
- [x] 3. Split into words (kuromoji)
- [x] 4. Pronunciation (romaji)
- [x] 5. Translation (English, from JMdict)
- [x] 6. User interface
- [ ] 7. OCR (faked in tests, real one checked by hand on a phone)

## To do

- [x] Build the Android app (needs JDK 21; release builds are signed with a key kept outside the repo)
- [x] Make the repository public, with a README, screenshots and contributor guides
- [ ] Publish a release with the APK, once the fixed app has been tried on the phone
- [x] Pronunciation: a Japanese voice that comes with the app (Kokoro, jf_gongitsune; replaced Piper Plus CSS10, which could not be understood)
- [ ] Try photo reading and translation on a real phone (finishes step 7). The first try found the dictionary not loading on Android, now fixed
- [x] Update the README
- [x] Dark theme, plainer layout and live camera scanning
- [x] Kanji details, word classes and pronunciation
- [x] Furigana and the share of each script
- [x] Recent texts, kept on the device
- [x] Stroke order of each kanji (KanjiVG)
- [x] Saved words, flashcard review and Anki export
- [x] Forms of verbs and adjectives
- [x] Kana chart
- [x] Sentence words and cards point at each other
- [x] Sentence structure: phrases and their roles
- [x] English and Turkish into Japanese (Android)
- [x] Dark theme only, and a Japanese logo
- [x] Merge the `android` branch into `main`
- [x] Spaced review: ask only the saved words that are due
- [x] Back up and restore saved words, and save files on Android, where the WebView cannot download them
