import { startApp } from "./app";
import { createDictionary } from "./dictionary";
import { isNative, readWithMlKit, translateWithMlKit } from "./native";
import { readWithTesseract } from "./ocr";
import { workerTranslator } from "./translator";
import { loadWordSplitter } from "./words";
import "./style.css";

// On Android, ML Kit does the reading and translating; the browser uses the models we serve.
const translate = isNative()
  ? translateWithMlKit()
  : workerTranslator(() => new Worker(new URL("./translate-worker.ts", import.meta.url), { type: "module" }));
const readPhoto = isNative() ? readWithMlKit() : readWithTesseract;

// Loads the model while the page opens, so the first sentence does not wait for it.
translate("猫").catch(console.error);

startApp(document.querySelector<HTMLElement>("#app")!, async () => {
  const [split, response] = await Promise.all([loadWordSplitter("/dict"), fetch("/dictionary.json")]);
  if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
  return { split, lookup: createDictionary(await response.json()) };
}, translate, readPhoto);
