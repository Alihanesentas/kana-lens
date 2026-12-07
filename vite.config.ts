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

export default defineConfig(({ mode }) => ({
  plugins: [serveDictionary],
  // Tests run in Node and need the real "path" module.
  resolve: mode === "test" ? {} : { alias: { path: here("./src/path-shim.ts") } },
}));
