import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import config from "../vite.config";

const version = (folder: string) => JSON.parse(readFileSync(join(folder, "package.json"), "utf8")).version;

// Should another package bring a newer ONNX runtime: given that one's files, transformers.js cannot
// start the translation model, and every sentence says "Translation not available."
test("the translation worker loads the ONNX runtime that transformers.js was built for", () => {
  const { resolve } = (config as (env: { mode: string; command: string }) => { resolve: { alias: Record<string, string> } })({
    mode: "development",
    command: "serve",
  });
  const runtime = resolve.alias["translation-runtime"]!;
  const wanted = JSON.parse(readFileSync("node_modules/@huggingface/transformers/package.json", "utf8")).dependencies["onnxruntime-web"];
  expect(version(join(runtime, ".."))).toBe(wanted);
});
