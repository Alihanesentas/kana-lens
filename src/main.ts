import { startApp } from "./app";
import { createDictionary } from "./dictionary";
import { readWithTesseract } from "./ocr";
import { workerTranslator } from "./translator";
import { loadWordSplitter } from "./words";
import "./style.css";

const translate = workerTranslator(
  () => new Worker(new URL("./translate-worker.ts", import.meta.url), { type: "module" }),
);
// Loads the model while the page opens, so the first sentence does not wait for it.
translate("猫").catch(console.error);

startApp(document.querySelector<HTMLElement>("#app")!, async () => {
  const [split, response] = await Promise.all([loadWordSplitter("/dict"), fetch("/dictionary.json")]);
  if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
  return { split, lookup: createDictionary(await response.json()) };
}, translate, readWithTesseract);
