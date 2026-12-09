export type ReadFile = (url: string) => Promise<ArrayBuffer>;

const isGzip = (data: Uint8Array) => data[0] === 0x1f && data[1] === 0x8b;

async function gunzip(data: Uint8Array): Promise<ArrayBuffer> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

// The word splitter's files are gzipped. The Android build unzips every .gz file it packs
// and drops the extension, so there the file is looked for without it.
export function dictionaryFiles(get: (url: string) => Promise<Response>): ReadFile {
  return async (url) => {
    let response = await get(url);
    if (!response.ok && url.endsWith(".gz")) response = await get(url.slice(0, -".gz".length));
    if (!response.ok) throw new Error(`${url} request failed: ${response.status}`);
    const data = new Uint8Array(await response.arrayBuffer());
    return isGzip(data) ? gunzip(data) : data.buffer;
  };
}
