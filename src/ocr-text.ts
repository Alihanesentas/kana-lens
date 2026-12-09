// Kana, kanji, Japanese punctuation and full-width forms.
const JAPANESE = "[\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Han}ー\\u3000-\\u303f\\uff00-\\uff60]";

// Tesseract puts spaces between Japanese characters, which would break the words apart.
const EXTRA_SPACE = new RegExp(`(?<=${JAPANESE})\\s+|\\s+(?=${JAPANESE})`, "gu");

// Stray lines and shadows are read as marks and long dashes.
const hasText = (line: string) => /[\p{L}\p{N}]/u.test(line.replaceAll("ー", ""));

// Kana and kanji, and the marks written among them; full-width Latin letters are left out.
const WRITTEN = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const NOT_JAPANESE = /[^\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー・　-〿！-＠［-｀｛-｠]+/gu;
// Dates, times and prices: 3月, 10:00から.
const NUMBER = /^\d+(?:[:.,/-]\d+)*$/;

// Signs mix English into the Japanese; only the Japanese is read.
export function japaneseOnly(text: string): string {
  return text
    .split("\n")
    .filter((line) => WRITTEN.test(line))
    .map((line) => line.replace(NOT_JAPANESE, (run) => (NUMBER.test(run) ? run : "")))
    .filter((line) => WRITTEN.test(line))
    .join("\n");
}

export function cleanOcrText(text: string): string {
  return text
    .split("\n")
    .filter(hasText)
    .map((line) => line.replace(/[|_]+/g, " ").replace(/ {2,}/g, " ").trim().replace(EXTRA_SPACE, ""))
    .join("\n");
}
