import { deviceCamera, type OpenCamera } from "./camera";
import { card, expandable, type Engine } from "./cards";
import { action, element } from "./dom";
import { kanaChart } from "./kana-chart";
import { recentTexts, savedPanel } from "./lists";
import type { ReadPhoto } from "./ocr";
import { savedWords, type Store } from "./saved";
import { scanner } from "./scanner";
import { link, sentence, translator } from "./sentence";
import type { Speak } from "./speech";
import type { Translate } from "./translator";
import { wordClasses } from "./word-class";

export type { Engine } from "./cards";
export type { Store } from "./saved";

export type Language = "ja" | "en" | "tr";

const LANGUAGES: { code: Language; name: string; placeholder: string }[] = [
  { code: "ja", name: "日本語", placeholder: "日本語を入力 / Type Japanese text" },
  { code: "en", name: "English", placeholder: "Type English to see it in Japanese" },
  { code: "tr", name: "Türkçe", placeholder: "Japoncasını görmek için Türkçe yazın" },
];

export type Options = {
  translate?: Translate;
  // Translators from English and Turkish into Japanese. Without them only Japanese is read.
  toJapanese?: Partial<Record<Exclude<Language, "ja">, Translate>>;
  readPhoto?: ReadPhoto;
  openCamera?: OpenCamera;
  speak?: Speak;
  store?: Store;
};

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  { translate, toJapanese, readPhoto, openCamera = deviceCamera, speak, store }: Options = {},
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = LANGUAGES[0]!.placeholder;
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const whole = element("div");
  const results = element("section", "", "cards");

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
  const scan = readPhoto && scanner(openCamera, readPhoto, fill);
  const recent = store && recentTexts(store, fill);
  const saved = store && savedWords(store);
  const savedList = saved && savedPanel(saved, fill, speak);
  // The chart is built the first time it is opened.
  const chart = document.createElement("details");
  chart.className = "kana";
  chart.append(element("summary", "Kana chart"));
  chart.addEventListener("toggle", () => {
    if (chart.open && !chart.querySelector(".chart")) chart.append(kanaChart(speak));
  });
  const extras = [recent?.node, savedList?.node, chart].filter((n): n is HTMLElement => Boolean(n));
  root.replaceChildren(...(scan ? scan.nodes : []), ...(switcher ? [switcher] : []), input, ...extras, status, whole, results);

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
  const translation = translate && translator(translate);
  // Hiding the readings lets the reader test themself; the choice outlives each new sentence.
  const furiganaToggle = () => {
    const button = action("Furigana", () => {
      const hidden = root.classList.toggle("no-furigana");
      button.setAttribute("aria-pressed", String(!hidden));
    }, "toggle");
    button.setAttribute("aria-pressed", String(!root.classList.contains("no-furigana")));
    return button;
  };
  // A text is kept once typing pauses, so half-typed words are not.
  let keeping: ReturnType<typeof setTimeout> | undefined;
  function read(japanese: string) {
    const words = engine.split(japanese).filter((w) => w.pos !== "記号");
    clearTimeout(keeping);
    const text = japanese.trim();
    if (recent && words.length > 0) keeping = setTimeout(() => recent.keep(text), 1000);
    const translated = translation?.(words.length > 0 ? text : "");
    const shown = words.length > 0 ? [sentence(japanese, words, { translation: translated, speak, furiganaToggle })] : [];
    whole.replaceChildren(...shown);
    const kinds = wordClasses(words);
    const cards = words.map((w, i) => expandable(card(w, engine.lookup(w), kinds[i]!, speak, saved), w, engine, speak));
    results.replaceChildren(...cards);
    link(whole, cards);
  }

  // English or Turkish is turned into Japanese once typing pauses; an answer for older text is dropped.
  let asked = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  function readInJapanese(text: string, into: Translate) {
    const mine = ++asked;
    clearTimeout(waiting);
    read("");
    status.textContent = text ? "Translating into Japanese…" : "";
    if (!text) return;
    waiting = setTimeout(async () => {
      try {
        const japanese = await into(text);
        if (mine !== asked) return;
        status.textContent = "";
        read(japanese);
      } catch (error) {
        console.error(error);
        if (mine === asked) status.textContent = "Translation into Japanese not available.";
      }
    }, 600);
  }

  input.addEventListener("input", () => {
    recent?.showFor(input.value);
    savedList?.showFor(input.value);
    chart.hidden = input.value.trim() !== "";
    const into = from === "ja" ? undefined : toJapanese?.[from];
    if (into) return readInJapanese(input.value.trim(), into);
    asked++;
    clearTimeout(waiting);
    status.textContent = "";
    read(input.value);
  });
}
