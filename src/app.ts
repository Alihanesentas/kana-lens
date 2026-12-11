import { deviceCamera, type OpenCamera } from "./camera";
import { card, expandable, type Engine } from "./cards";
import { action, element } from "./dom";
import { downloadFile, type SaveFile } from "./files";
import { kanaChart } from "./kana-chart";
import { recentTexts, savedPanel } from "./lists";
import type { ReadPhoto } from "./ocr";
import { savedWords, type Store } from "./saved";
import { scanner, webSource, type Source } from "./scanner";
import { hasJapanese } from "./script";
import { link, sentence, translator } from "./sentence";
import type { Speak } from "./speech";
import type { Translate } from "./translator";
import { TranslationError } from "./deepl";
import { wordClasses } from "./word-class";
import type { Entry } from "./dictionary";
import type { Word } from "./words";

export type { Engine } from "./cards";
export type { Store } from "./saved";

export type Language = "ja" | "en" | "tr";

const LANGUAGES: { code: Language; name: string; placeholder: string }[] = [
  { code: "ja", name: "日本語", placeholder: "日本語を入力 / Type Japanese text" },
  { code: "en", name: "English", placeholder: "Type English to see it in Japanese" },
  { code: "tr", name: "Türkçe", placeholder: "Japoncasını görmek için Türkçe yazın" },
];

// Where the DeepL key is kept on the device.
export type KeyStore = { get: () => string | undefined; set: (key: string) => void };

export type Options = {
  translate?: Translate;
  // Translators from English and Turkish into Japanese. Without them only Japanese is read.
  toJapanese?: Partial<Record<Exclude<Language, "ja">, Translate>>;
  // Turkish into English, to look Turkish words up in the English meanings of the dictionary.
  toEnglish?: Translate;
  // The DeepL key those translators use, asked for when there is none or DeepL refuses it.
  translationKey?: KeyStore;
  readPhoto?: ReadPhoto;
  openCamera?: OpenCamera;
  // The phone's own live camera; without it the browser camera and `readPhoto` are used.
  live?: Source;
  speak?: Speak;
  store?: Store;
  // Where exported and backed-up files go; the browser downloads them.
  saveFile?: SaveFile;
};

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  { translate, toJapanese, toEnglish, translationKey, readPhoto, openCamera = deviceCamera, live, speak, store, saveFile = downloadFile }: Options = {},
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = LANGUAGES[0]!.placeholder;
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const results = element("div", "", "passages");
  const found = element("div", "", "found");
  // English and Turkish go to DeepL, which needs each person's own key.
  const keyBox = element("div", "", "key");
  keyBox.hidden = true;
  const keyInput = document.createElement("input");
  keyInput.type = "text";
  keyInput.placeholder = "DeepL API key";
  keyInput.autocomplete = "off";
  keyInput.spellcheck = false;
  keyInput.setAttribute("aria-label", "DeepL API key");
  const signUp = element("a", "Get a free key") as HTMLAnchorElement;
  signUp.href = "https://www.deepl.com/pro-api";
  signUp.target = "_blank";
  signUp.rel = "noopener noreferrer";
  const keyNote = element("p", "English and Turkish are translated by DeepL, over the internet, so what you type here is sent to DeepL. Its free plan gives 500,000 characters a month. ");
  keyNote.append(signUp);
  const saveKey = action("Save", () => {
    const key = keyInput.value.trim();
    if (!key) return;
    translationKey?.set(key);
    keyInput.value = "";
    keyRefused = false;
    showKey(false);
    input.dispatchEvent(new Event("input"));
  }, "primary");
  const keyRow = element("div", "", "row");
  keyRow.append(keyInput, saveKey);
  keyBox.append(keyNote, keyRow);
  const changeKey = action("DeepL key", () => showKey(true), "key-change");
  changeKey.hidden = true;
  let keyRefused = false;
  // The box shows when there is no key or DeepL refused it, or when asked for.
  function showKey(open = !translationKey?.get() || keyRefused) {
    const typingOther = from !== "ja" && Boolean(translationKey);
    keyBox.hidden = !(typingOther && open);
    changeKey.hidden = !typingOther || !keyBox.hidden;
  }

  // The language typed in. Anything but Japanese is turned into Japanese first.
  let from: Language = "ja";
  const offered = LANGUAGES.filter((l) => l.code === "ja" || toJapanese?.[l.code]);
  const switcher = offered.length > 1 ? element("div", "", "from") : undefined;
  switcher?.setAttribute("role", "group");
  switcher?.setAttribute("aria-label", "Language of the text");
  function choose(language: Language) {
    from = language;
    input.placeholder = LANGUAGES.find((l) => l.code === language)!.placeholder;
    switcher?.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.code === language)));
    showKey();
  }
  for (const language of offered) {
    const button = action(language.name, () => {
      choose(language.code);
      input.dispatchEvent(new Event("input"));
      input.focus();
    }, "toggle");
    button.dataset.code = language.code;
    switcher?.append(button);
  }
  choose("ja");

  // Scanned, recent and saved texts are Japanese.
  const fill = (text: string) => {
    choose("ja");
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  // A box tapped in the viewfinder takes the page to the cards of its text.
  const go = (i: number) => results.children[i]?.scrollIntoView({ behavior: "smooth", block: "start" });
  const source = live ?? (readPhoto && webSource(openCamera, readPhoto));
  const scan = source && scanner(source, fill, go);
  const recent = store && recentTexts(store, fill);
  const saved = store && savedWords(store);
  const savedList = saved && savedPanel(saved, fill, saveFile, speak);
  // The chart is built the first time it is opened.
  const chart = document.createElement("details");
  chart.className = "kana";
  chart.append(element("summary", "Kana chart"));
  chart.addEventListener("toggle", () => {
    if (chart.open && !chart.querySelector(".chart")) chart.append(kanaChart(speak));
  });
  const extras = [recent?.node, savedList?.node, chart].filter((n): n is HTMLElement => Boolean(n));
  root.replaceChildren(...(scan ? scan.nodes : []), ...(switcher ? [switcher] : []), keyBox, input, changeKey, ...extras, status, found, results);

  let engine: Engine;
  try {
    engine = await load();
  } catch (error) {
    console.error(error);
    status.textContent = "Could not load the dictionary. Reload the page to try again.";
    return;
  }

  status.textContent = "";
  input.disabled = false;
  scan?.enable();
  // One translator for each line, so each keeps its own answer while the others change.
  const translations: ((text: string) => HTMLElement)[] = [];
  // Hiding the readings lets the reader test themself; the choice outlives each new sentence.
  const furiganaToggle = () => {
    const button = action("Furigana", () => {
      const shown = !root.classList.toggle("no-furigana");
      root.querySelectorAll("[data-furigana]").forEach((b) => b.setAttribute("aria-pressed", String(shown)));
    }, "toggle");
    button.dataset.furigana = "";
    button.setAttribute("aria-pressed", String(!root.classList.contains("no-furigana")));
    return button;
  };

  // A line of text with its sentence above and its word cards in a row below.
  function passage(text: string, words: Word[], i: number, count: number): HTMLElement {
    const node = element("section", "", "passage");
    if (count > 1) {
      node.append(element("span", String(i + 1), "number"));
      node.setAttribute("aria-label", `Text ${i + 1}`);
    }
    const translation = translate && (translations[i] ??= translator(translate))(text);
    const whole = sentence(text, words, { translation, speak, furiganaToggle });
    const kinds = wordClasses(words);
    const cards = words.map((w, j) => expandable(card(w, engine.lookup(w), kinds[j]!, speak, saved), w, engine, speak));
    const row = element("div", "", "cards");
    row.append(...cards);
    node.append(whole, row);
    link(whole, cards);
    return node;
  }

  // Each line is read on its own: a scan puts every text it finds on a line of its own.
  let keeping: ReturnType<typeof setTimeout> | undefined;
  function read(japanese: string) {
    const lines = japanese
      .split("\n")
      .map((line) => line.trim())
      .map((line) => ({ line, words: engine.split(line).filter((w) => w.pos !== "記号") }))
      .filter(({ words }) => words.length > 0);
    // A text is kept once typing pauses, so half-typed words are not.
    clearTimeout(keeping);
    const text = japanese.trim();
    if (recent && lines.length > 0) keeping = setTimeout(() => recent.keep(text), 1000);
    clearTimeout(preparing);
    if (speak?.prepare && lines.length > 0) preparing = setTimeout(() => speak.prepare?.(toSay(lines.flatMap((l) => l.words))), 1000);
    translations.slice(lines.length).forEach((translation) => translation(""));
    results.replaceChildren(...lines.map(({ line, words }, i) => passage(line, words, i, lines.length)));
  }
  let preparing: ReturnType<typeof setTimeout> | undefined;

  // The words of the cards as their listen buttons say them, once each. Particles and endings
  // come last: they are listened to least.
  function toSay(words: Word[]): string[] {
    const small = (w: Word) => w.pos === "助詞" || w.pos === "助動詞";
    const said = [...words.filter((w) => !small(w)), ...words.filter(small)].map((w) => w.spoken ?? w.surface);
    return [...new Set(said)];
  }

  // English or Turkish is turned into Japanese once typing pauses; an answer for older text is dropped.
  let asked = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  // Dictionary words for what was typed, each opening as Japanese when chosen.
  function showFound(english: string, entries: Entry[]) {
    found.replaceChildren();
    if (entries.length === 0) return;
    const list = element("div", "", "list");
    for (const entry of entries) {
      const written = entry.kanji[0] ?? entry.kana[0]!;
      const button = action("", () => fill(written));
      const word = element("span", written, "word");
      word.lang = "ja";
      const kana = element("span", entry.kanji[0] ? entry.kana[0]! : "", "kana");
      kana.lang = "ja";
      button.append(word, kana, element("span", entry.meanings[0]!, "meaning"));
      list.append(button);
    }
    found.append(element("p", `Japanese words for “${english}”`, "label"), list);
  }

  async function lookUp(text: string, mine: number) {
    if (!engine.find) return;
    const english = from === "tr" ? await toEnglish?.(text).catch((error) => console.error(error)) : text;
    if (mine === asked && english) showFound(english.trim(), engine.find(english));
  }

  async function translateInto(text: string, into: Translate, mine: number) {
    try {
      const japanese = await into(text);
      if (mine !== asked) return;
      // ML Kit may hand an unknown word back as it is.
      const isJapanese = hasJapanese(japanese);
      status.textContent = isJapanese ? "" : "No Japanese translation found.";
      if (isJapanese) read(japanese);
    } catch (error) {
      console.error(error);
      if (mine !== asked) return;
      status.textContent = failureMessage(error);
      if (error instanceof TranslationError && error.reason === "key") {
        keyRefused = Boolean(translationKey?.get());
        showKey(true);
      }
    }
  }

  function failureMessage(error: unknown): string {
    if (!(error instanceof TranslationError)) return "Translation into Japanese not available.";
    switch (error.reason) {
      case "key":
        return translationKey?.get() ? "DeepL did not accept the key. Check it and paste it again." : "A DeepL API key is needed to translate into Japanese.";
      case "quota":
        return "This month's free DeepL characters are used up.";
      case "offline":
        return "No internet connection: translating into Japanese needs one.";
      case "busy":
        return "DeepL is busy. Try again in a moment.";
      default:
        return "Translation into Japanese not available.";
    }
  }

  function readInJapanese(text: string, into: Translate) {
    const mine = ++asked;
    clearTimeout(waiting);
    read("");
    found.replaceChildren();
    status.textContent = text ? "Translating into Japanese…" : "";
    if (!text) return;
    waiting = setTimeout(() => void Promise.all([lookUp(text, mine), translateInto(text, into, mine)]), 600);
  }

  input.addEventListener("input", () => {
    recent?.showFor(input.value);
    chart.hidden = input.value.trim() !== "";
    const into = from === "ja" ? undefined : toJapanese?.[from];
    if (into) return readInJapanese(input.value.trim(), into);
    asked++;
    clearTimeout(waiting);
    status.textContent = "";
    found.replaceChildren();
    read(input.value);
  });
}
