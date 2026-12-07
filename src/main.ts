import { startApp } from "./app";
import { createDictionary } from "./dictionary";
import { loadWordSplitter } from "./words";
import "./style.css";

startApp(document.querySelector<HTMLElement>("#app")!, async () => {
  const [split, response] = await Promise.all([loadWordSplitter("/dict"), fetch("/dictionary.json")]);
  if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
  return { split, lookup: createDictionary(await response.json()) };
});
