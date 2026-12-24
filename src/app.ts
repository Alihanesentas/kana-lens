import { expressionList } from "./expressions";
import { deviceCamera, type OpenCamera } from "./camera";
import { card, expandable, type Engine } from "./cards";
import { action, element } from "./dom";
import { drawPanel, type LoadShapes } from "./draw-kanji";
import { downloadFile, type SaveFile } from "./files";
import { kanaChart } from "./kana-chart";
import { kanjiPanel } from "./kanji-chart";
import { knownKanji, markReadings, onlyNewToggle } from "./known-kanji";
import { recentTexts, savedPanel } from "./lists";
import { withoutMarks } from "./marks";
import type { ReadPhoto } from "./ocr";
import { romajiToKana, wordsForKana } from "./romaji-input";
import { savedWords, type Store } from "./saved";
import { scanner, webSource, type Source } from "./scanner";
import { hasJapanese, toKatakana } from "./script";
import { link, sentence, translator } from "./sentence";
import type { Speak } from "./speech";
import type { Translate } from "./translator";
import { TranslationError } from "./google";
import { saveAllButton, showSaved } from "./save-all";
import { wordClasses } from "./word-class";
import { spelling, type Entry } from "./dictionary";
import type { Word } from "./words";
import { savedFrom, type SavedHere } from "./seen-in";

export type { Engine } from "./cards";
export type { Store } from "./saved";

export type Language = "ja" | "en" | "tr";

const LANGUAGES: { code: Language; name: string; placeholder: string }[] = [
  { code: "ja", name: "日本語", placeholder: "日本語を入力 / Type Japanese text or romaji" },
  { code: "en", name: "English", placeholder: "Type English to see it in Japanese" },
  { code: "tr", name: "Türkçe", placeholder: "Japoncasını görmek için Türkçe yazın" },
];

const LONG = 300;

export type Options = {
  translate?: Translate;
  // Translators from English and Turkish into Japanese. Without them only Japanese is read.
  toJapanese?: Partial<Record<Exclude<Language, "ja">, Translate>>;
  // Turkish into English, to look Turkish words up in the English meanings of the dictionary.
  toEnglish?: Translate;
  readPhoto?: ReadPhoto;
  openCamera?: OpenCamera;
  // The phone's own live camera; without it the browser camera and `readPhoto` are used.
  live?: Source;
  speak?: Speak;
  // The strokes of all kanji, to find one by drawing it.
  shapes?: LoadShapes;
  store?: Store;
  // Where exported and backed-up files go; the browser downloads them.
  saveFile?: SaveFile;
};

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  { translate, toJapanese, toEnglish, readPhoto, openCamera = deviceCamera, live, speak, shapes, store, saveFile = downloadFile }: Options = {},
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = LANGUAGES[0]!.placeholder;
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const results = element("div", "", "passages");
  const found = element("div", "", "found");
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
  // The charts read what is known when they are built, so they are built again after a restore.
  const rebuildCharts = () =>
    root.querySelectorAll<HTMLDetailsElement>("details.kana, details.kanji-chart").forEach((panel) => {
      panel.open = false;
      panel.querySelector(".chart")?.remove();
    });
  const known = knownKanji(store);
  const saved = store && savedWords(store);
  const savedList = saved && savedPanel(saved, fill, saveFile, speak, store, () => {
    rebuildCharts();
    known.refresh();
  });
  // A word can be saved on its card, among the expressions, all at once, and taken off the list.
  saved?.onChange(() => results.querySelectorAll<HTMLElement>("[data-save]").forEach((button) => showSaved(button, saved)));
  window.addEventListener("storage", ({ key }) => {
    if (key === "saved") saved?.reload();
    if (key === "known-kanji") known.refresh();
  });
  // The chart is built the first time it is opened.
  const chart = document.createElement("details");
  chart.className = "kana";
  chart.append(element("summary", "Kana chart"));
  chart.addEventListener("toggle", () => {
    if (chart.open && !chart.querySelector(".chart")) chart.append(kanaChart(speak, store));
  });
  let engine: Engine;
  // Drawn kanji are added to the Japanese text, one after another.
  const drawing = shapes && drawPanel(shapes, (char) => engine?.kanji?.(char)?.frequency, (char) => fill((from === "ja" ? input.value : "") + char));
  if (drawing) drawing.hidden = true;
  const extras = [recent?.node, savedList?.node, drawing, chart].filter((n): n is HTMLElement => Boolean(n));
  root.replaceChildren(...(scan ? scan.nodes : []), ...(switcher ? [switcher] : []), input, ...extras, status, found, results);

  try {
    engine = await load();
  } catch (error) {
    console.error(error);
    status.textContent = "Could not load the dictionary. Reload the page to try again.";
    return;
  }

  status.textContent = "";
  if (engine.kanji?.all) {
    const panel = kanjiPanel(engine.kanji.all, fill, store);
    chart.after(panel);
    input.addEventListener("input", () => (panel.hidden = input.value.trim() !== ""));
  }
  engine.known = known;
  const onlyNew = onlyNewToggle(root, known, store);
  // Readings come with every sentence, card and list, some of them later.
  new MutationObserver(() => known.some() && markReadings(results, known)).observe(results, { childList: true, subtree: true });
  input.disabled = false;
  scan?.enable();
  if (drawing) drawing.hidden = false;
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

  function meansTogether(word: Word): Entry[] {
    const found = engine.lookup(word);
    const compound = found.length > 0 ? undefined : engine.compounds?.find(word.base);
    return compound ? [compound] : found;
  }

  // What each line still asks for, to ask again once the connection is back.
  const fetches = new WeakMap<Element, () => void>();
  window.addEventListener("online", () => [...results.children].forEach((node) => fetches.get(node)?.()));

  // A line of text with its sentence above and its word cards in a row below.
  function passage(text: string, words: Word[], i: number, count: number): HTMLElement {
    const node = element("section", "", "passage");
    if (count > 1) {
      node.append(element("span", String(i + 1), "number"));
      node.setAttribute("aria-label", `Text ${i + 1}`);
    }
    const translation = translate && (translations[i] ??= translator(translate))(text);
    const savedHere = saved && savedFrom(saved, text);
    const whole = sentence(text, words, { translation, speak, furiganaToggle });
    const tell = () => {
      const together = expressionList(words, meansTogether, { speak, saved: savedHere });
      whole.querySelector(".expressions")?.remove();
      if (together) whole.querySelector(".phrases")!.after(together);
    };
    // With what is known at once, and again when more has been fetched.
    tell();
    whole.querySelector(".line .tools")!.append(onlyNew());
    const kinds = wordClasses(words);
    const cards = words.map((w, j) => expandable(card(w, engine.lookup(w), kinds[j]!, speak, savedHere), w, engine, speak));
    const row = element("div", "", "cards");
    row.append(...cards);
    node.append(whole, row);
    // Again when more words have a meaning to be saved with.
    const offerAll = () => {
      const button = saved && saveAllButton(text, words, engine.lookup, saved);
      if (!button) return;
      node.querySelector(".save-all")?.remove();
      row.before(button);
    };
    offerAll();
    link(whole, cards);
    const fetchMore = () => {
      void engine.compounds?.load(words).then((more) => more && tell());
      void engine.rest?.(words).then((more) => {
        if (!more) return;
        fillIn(cards, words, kinds, savedHere);
        offerAll();
      });
    };
    fetchMore();
    fetches.set(node, fetchMore);
    return node;
  }

  // Gives the cards that had no meaning theirs, in place, as one may have been opened already.
  function fillIn(cards: HTMLElement[], words: Word[], kinds: string[], savedHere?: SavedHere) {
    cards.forEach((old, i) => {
      if (!old.querySelector(".body .empty")) return;
      const fresh = card(words[i]!, engine.lookup(words[i]!), kinds[i]!, speak, savedHere);
      for (const part of [".head", ".body"]) old.querySelector(part)!.replaceWith(fresh.querySelector(part)!);
    });
  }

  // Each line is read on its own: a scan puts every text it finds on a line of its own.
  let keeping: ReturnType<typeof setTimeout> | undefined;
  type Line = { line: string; words: Word[] };
  let shown: Line[] = [];
  let drawingLater: ReturnType<typeof setTimeout> | undefined;
  // A long text is read once typing pauses, as the cards of a hundred words take a slow phone a while.
  function read(japanese: string) {
    clearTimeout(drawingLater);
    if (japanese.length > LONG) drawingLater = setTimeout(() => readNow(japanese), 250);
    else readNow(japanese);
  }

  function readNow(japanese: string) {
    const known = new Map(shown.map((line) => [line.line, line]));
    const lines = japanese
      .split("\n")
      .map((line) => line.trim())
      .map((line): Line => known.get(line) ?? { line, words: withoutMarks(engine.split(line)) })
      .filter(({ words }) => words.length > 0);
    // A text is kept once typing pauses, so half-typed words are not.
    clearTimeout(keeping);
    const text = japanese.trim();
    if (recent && lines.length > 0) keeping = setTimeout(() => recent.keep(text), 1000);
    clearTimeout(preparing);
    if (speak?.prepare && lines.length > 0) preparing = setTimeout(() => speak.prepare?.(toSay(lines.flatMap((l) => l.words))), 1000);
    translations.slice(lines.length).forEach((translation) => translation(""));
    show(lines);
  }

  // Lines that did not change stay as they are, with the cards the reader opened.
  function show(lines: Line[]) {
    const numbered = lines.length > 1 === shown.length > 1;
    lines.forEach(({ line, words }, i) => {
      const there = results.children[i];
      if (!there || !numbered || shown[i]?.line !== line) {
        const node = passage(line, words, i, lines.length);
        if (there) there.replaceWith(node);
        else results.append(node);
        return;
      }
      // A translation that failed is asked for again.
      const translation = translations[i]?.(line);
      if (translation && !there.contains(translation)) there.querySelector(".translation")?.replaceWith(translation);
    });
    while (results.children.length > lines.length) results.lastElementChild!.remove();
    shown = lines;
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
  // The word as it is mostly written, unless that would open another one: くも is a cloud before a spider.
  function toOpen(entry: Entry): string {
    const written = spelling(entry);
    const [word, ...others] = engine.split(written);
    const opens = word && others.length === 0 ? engine.lookup(word)[0] : undefined;
    return opens && opens !== entry ? (entry.kanji[0] ?? written) : written;
  }

  // Dictionary words for what was typed, each opening as Japanese when chosen.
  function showFound(typed: string, entries: Entry[]) {
    found.replaceChildren();
    if (entries.length === 0) return;
    const list = element("div", "", "list");
    for (const entry of entries) {
      const written = toOpen(entry);
      const button = action("", () => fill(written));
      const word = element("span", written, "word");
      word.lang = "ja";
      const kana = element("span", written === entry.kana[0] ? "" : entry.kana[0]!, "kana");
      kana.lang = "ja";
      button.append(word, kana, element("span", entry.meanings[0]!, "meaning"));
      list.append(button);
    }
    found.append(element("p", `Japanese words for “${typed}”`, "label"), list);
  }

  // Romaji is offered as the words it can mean, and as kana for what the dictionary does not list.
  function showRomaji(typed: string, kana: string) {
    const lookup = (said: string) => engine.lookup({ surface: said, base: said, reading: toKatakana(said), romaji: typed, pos: "名詞" });
    const entries = wordsForKana(kana, lookup, (char) => engine.kanji?.(char)?.frequency);
    const listed = entries.some((entry) => !entry.kanji[0] && entry.kana[0] === kana);
    showFound(typed, listed ? entries : [...entries, { kanji: [], kana: [kana], meanings: ["as typed, in kana"] }]);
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
    }
  }

  function failureMessage(error: unknown): string {
    if (!(error instanceof TranslationError)) return "Translation into Japanese not available.";
    switch (error.reason) {
      case "offline":
        return "No internet connection: translating into Japanese needs one.";
      case "busy":
        return "Google Translate is busy. Try again in a moment.";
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
    const kana = romajiToKana(input.value);
    if (kana) showRomaji(input.value.trim(), kana);
    read(kana ? "" : input.value);
  });
}
