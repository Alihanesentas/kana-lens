import { gzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { dictionaryFiles } from "../src/dictionary-file";

const bytes = new Uint8Array([1, 2, 3, 4]);

// A server holding the given files, which answers anything else with 404.
function server(files: Record<string, Uint8Array>) {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    const body = files[url];
    return body ? new Response(new Blob([body as BlobPart])) : new Response(null, { status: 404 });
  };
  return { asked, read: dictionaryFiles(get) };
}

describe("reading the word splitter's dictionary files", () => {
  test("unzips a gzipped file", async () => {
    const { read } = server({ "/dict/base.dat.gz": gzipSync(bytes) });
    expect(new Uint8Array(await read("/dict/base.dat.gz"))).toEqual(bytes);
  });

  test("falls back to the unzipped file the Android build leaves", async () => {
    const { read, asked } = server({ "/dict/base.dat": bytes });
    expect(new Uint8Array(await read("/dict/base.dat.gz"))).toEqual(bytes);
    expect(asked).toEqual(["/dict/base.dat.gz", "/dict/base.dat"]);
  });

  test("fails when neither file is there", async () => {
    const { read } = server({});
    await expect(read("/dict/base.dat.gz")).rejects.toThrow("/dict/base.dat.gz");
  });
});
