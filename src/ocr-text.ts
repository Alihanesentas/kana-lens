// Kana, kanji, Japanese punctuation and full-width forms.
const JAPANESE = "[\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Han}ー\\u3000-\\u303f\\uff00-\\uff60]";

// Tesseract puts spaces between Japanese characters, which would break the words apart.
const EXTRA_SPACE = new RegExp(`(?<=${JAPANESE})\\s+|\\s+(?=${JAPANESE})`, "gu");

// Stray lines and shadows are read as marks and long dashes.
const hasText = (line: string) => /[\p{L}\p{N}]/u.test(line.replaceAll("ー", ""));

export function cleanOcrText(text: string): string {
  return text
    .split("\n")
    .filter(hasText)
    .map((line) => line.replace(/[|_]+/g, " ").replace(/ {2,}/g, " ").trim().replace(EXTRA_SPACE, ""))
    .join("\n");
}
