// The people and projects kana lens is built on, thanked at the bottom of the page.
import { element } from "./dom";

type Credit = { name: string; by: string; url: string; use: string };

export const CREDITS: Credit[] = [
  { name: "FuguMT", by: "staka, made ready for the browser by Kadonox", url: "https://huggingface.co/staka/fugumt-ja-en", use: "translation between Japanese and English" },
  { name: "OPUS-MT", by: "Jörg Tiedemann and Helsinki-NLP, as ONNX by Xenova", url: "https://huggingface.co/Helsinki-NLP/opus-mt-tr-en", use: "translation from Turkish" },
  { name: "JMdict and KANJIDIC2", by: "Jim Breen and the EDRDG", url: "https://www.edrdg.org/", use: "word meanings and kanji" },
  { name: "jmdict-simplified", by: "scriptin", url: "https://github.com/scriptin/jmdict-simplified", use: "the dictionaries as JSON" },
  { name: "KanjiVG", by: "Ulrich Apel", url: "https://kanjivg.tagaini.net", use: "stroke order" },
  { name: "kuromoji.js", by: "Takuya Asano", url: "https://github.com/takuyaa/kuromoji.js", use: "cutting sentences into words" },
  { name: "MeCab and IPADIC", by: "Taku Kudo and NAIST", url: "https://taku910.github.io/mecab/", use: "the word splitter's dictionary" },
  { name: "Kokoro", by: "hexgrad, as ONNX by onnx-community", url: "https://huggingface.co/hexgrad/Kokoro-82M", use: "the Japanese voice" },
  { name: "misaki", by: "hexgrad", url: "https://github.com/hexgrad/misaki", use: "how the voice says Japanese" },
  { name: "Transformers.js", by: "Joshua Lochner (Xenova) and Hugging Face", url: "https://github.com/huggingface/transformers.js", use: "running the translation models" },
  { name: "ONNX Runtime", by: "Microsoft", url: "https://onnxruntime.ai", use: "running the models" },
  { name: "Tesseract.js", by: "naptha", url: "https://github.com/naptha/tesseract.js", use: "reading photos in the browser" },
  { name: "VOICEVOX", by: "Hiroshiba", url: "https://voicevox.hiroshiba.jp/", use: "the voice in the browser, when it runs" },
  { name: "ML Kit and CameraX", by: "Google", url: "https://developers.google.com/ml-kit", use: "reading the camera and translating Japanese on Android" },
  { name: "Capacitor", by: "Ionic", url: "https://capacitorjs.com", use: "the Android app" },
];

export function credits(): HTMLElement {
  const footer = element("footer", "", "credits");
  footer.append(element("h2", "Thanks"), element("p", "kana lens is built on the work of these people and projects."));
  const list = element("ul");
  for (const { name, by, url, use } of CREDITS) {
    const link = element("a", name) as HTMLAnchorElement;
    link.href = url;
    // In the Android app a link opened here would replace the app; outside, it opens in the browser.
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const item = element("li");
    item.append(link, ` by ${by}: ${use}`);
    list.append(item);
  }
  footer.append(list);
  return footer;
}
