// The Japanese voice: Google Translate's, over the internet, at the address its own pages use, which
// needs no key. Google answers it only without a Referer, which a page always sends, so on Android
// the phone asks for the sound itself (native.ts) and in the browser our server does (vite.config.ts).
import { WAIT_MS } from "./google";
import type { Synthesize } from "./speech";

// Gets the sound at the address, as Google's MP3.
export type GetAudio = (url: string, signal?: AbortSignal) => Promise<Blob>;

const ADDRESS = "https://translate.google.com/translate_tts";

// Google refuses a text longer than 200 characters, so a longer one is said in pieces.
export const MAX_PIECE = 180;

export const speechAddress = (text: string) =>
  `${ADDRESS}?${new URLSearchParams({ ie: "UTF-8", client: "tw-ob", tl: "ja", q: text })}`;

// Cuts the text after the ends of sentences, then after commas, and only where neither is near
// enough, in the middle; each piece is at most `max` characters.
export function pieces(text: string, max = MAX_PIECE): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    const cut = lastEnd(head, /[。．！？!?\n]/) ?? lastEnd(head, /[、，,；;\s]/) ?? max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out.filter(Boolean);
}

function lastEnd(text: string, marks: RegExp): number | undefined {
  for (let i = text.length - 1; i > 0; i--) if (marks.test(text[i]!)) return i + 1;
  return undefined;
}

export function googleVoice(get: GetAudio): Synthesize {
  return async (text, signal) => {
    const sounds: Blob[] = [];
    for (const piece of pieces(text)) sounds.push(await get(speechAddress(piece), signal));
    if (!sounds.length) throw new Error(`Nothing to say in "${text}"`);
    // MP3 is a run of frames, so the pieces play one after another when joined.
    return new Blob(sounds, { type: "audio/mpeg" });
  };
}

// In the browser the sound comes through our server, which leaves the Referer out.
export const audioThroughServer: GetAudio = async (url, signal) => {
  // A request that stalls is given up, so the words asked for after it are not kept waiting.
  const wait = AbortSignal.timeout(WAIT_MS);
  const response = await fetch(url.replace(ADDRESS, "/google-speech"), {
    signal: signal ? AbortSignal.any([signal, wait]) : wait,
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error(`Google's voice answered ${response.status}`);
  return response.blob();
};
