import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Connect, type Plugin } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// kuromoji unzips its data itself, so the server must not label it as gzip-encoded.
const rawDictionary: Connect.NextHandleFunction = (request, response, next) => {
  const url = request.url?.split("?")[0] ?? "";
  if (!url.startsWith("/dict/") || !url.endsWith(".gz")) return next();
  readFile(here(`./public/dict/${basename(url)}`)).then((data) => {
    response.setHeader("Content-Type", "application/octet-stream");
    response.end(data);
  }, next);
};

const serveDictionary: Plugin = {
  name: "serve-raw-dictionary",
  configureServer: (server) => void server.middlewares.use(rawDictionary),
  configurePreviewServer: (server) => void server.middlewares.use(rawDictionary),
};

// transformers.js runs on the ONNX runtime it pins. Should another package bring a newer one, npm puts
// that at the top of node_modules and keeps transformers' own copy in its folder. The translation
// worker must load the files of that copy, or the model does not start.
const nestedRuntime = here("./node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist");
const translationRuntime = existsSync(nestedRuntime) ? nestedRuntime : here("./node_modules/onnxruntime-web/dist");

// Google's voice does not answer a request that names a page, so in the browser it comes through
// this server, which sends none.
const googleSpeech = {
  "/google-speech": {
    target: "https://translate.google.com",
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/google-speech/, "/translate_tts"),
    headers: { referer: "" },
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [serveDictionary],
  server: { proxy: googleSpeech },
  preview: { proxy: googleSpeech },
  // The alias looks like a package, which the dev server would bundle and so lose the `?url`.
  optimizeDeps: { exclude: ["translation-runtime"] },
  resolve: {
    alias: {
      "translation-runtime": translationRuntime,
      // Tests run in Node and need the real "path" module.
      ...(mode === "test" ? {} : { path: here("./src/path-shim.ts") }),
    },
  },
}));
