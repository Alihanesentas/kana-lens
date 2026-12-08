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

export type Options = {
  translate?: Translate;
  readPhoto?: ReadPhoto;
  openCamera?: OpenCamera;
  speak?: Speak;
  store?: Store;
};

export async function startApp(
  root: HTMLElement,
  load: () => Promise<Engine>,
  { translate, readPhoto, openCamera = deviceCamera, speak, store }: Options = {},
): Promise<void> {
  const input = document.createElement("textarea");
  input.placeholder = "日本語を入力 / Type Japanese text";
  input.rows = 3;
  input.disabled = true;
  const status = element("p", "Loading dictionary…");
  status.setAttribute("role", "status");
  const whole = element("div");
  const results = element("section", "", "cards");
  const scan =
    readPhoto &&
    scanner(openCamera, readPhoto, (text) => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
    });
  const recent =
    store &&
    recentTexts(store, (text) => {
      input.value = text;
      input.dispatchEvent(new Event("input"));
    });
  const saved = store && savedWords(store);
  const savedList =
    saved &&
    savedPanel(
      saved,
      (text) => {
        input.value = text;
        input.dispatchEvent(new Event("input"));
      },
      speak,
    );
  // The chart is built the first time it is opened.
  const chart = document.createElement("details");
  chart.className = "kana";
  chart.append(element("summary", "Kana chart"));
  chart.addEventListener("toggle", () => {
    if (chart.open && !chart.querySelector(".chart")) chart.append(kanaChart(speak));
  });
  const extras = [recent?.node, savedList?.node, chart].filter((n): n is HTMLElement => Boolean(n));
  root.replaceChildren(...(scan ? scan.nodes : []), input, ...extras, status, whole, results);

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
  input.addEventListener("input", () => {
    const words = engine.split(input.value).filter((w) => w.pos !== "記号");
    recent?.showFor(input.value);
    savedList?.showFor(input.value);
    chart.hidden = input.value.trim() !== "";
    clearTimeout(keeping);
    const text = input.value.trim();
    if (recent && words.length > 0) keeping = setTimeout(() => recent.keep(text), 1000);
    const translated = translation?.(words.length > 0 ? input.value.trim() : "");
    const shown = words.length > 0 ? [sentence(input.value, words, { translation: translated, speak, furiganaToggle })] : [];
    whole.replaceChildren(...shown);
    const kinds = wordClasses(words);
    const cards = words.map((w, i) => expandable(card(w, engine.lookup(w), kinds[i]!, speak, saved), w, engine, speak));
    results.replaceChildren(...cards);
    link(whole, cards);
  });
}
