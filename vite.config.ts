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

// transformers.js runs on the ONNX runtime it pins. The voice brings a newer one, which npm puts at the
// top of node_modules, keeping transformers' own copy in its folder. The translation worker must load
// the files of that copy, or the model does not start.
const nestedRuntime = here("./node_modules/@huggingface/transformers/node_modules/onnxruntime-web/dist");
const translationRuntime = existsSync(nestedRuntime) ? nestedRuntime : here("./node_modules/onnxruntime-web/dist");

// DeepL does not answer requests from a web page, so in the browser they go through this server.
const deepl = {
  "/deepl-free": { target: "https://api-free.deepl.com", changeOrigin: true, rewrite: (path: string) => path.replace(/^\/deepl-free/, "") },
  "/deepl-pro": { target: "https://api.deepl.com", changeOrigin: true, rewrite: (path: string) => path.replace(/^\/deepl-pro/, "") },
};

export default defineConfig(({ mode }) => ({
  plugins: [serveDictionary],
  server: { proxy: deepl },
  preview: { proxy: deepl },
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
