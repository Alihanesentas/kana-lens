// English and Turkish are turned into Japanese by Google Translate, over the internet, at the address
// its own web pages use, which needs no key. The small models that fit on the phone lost what a
// sentence meant too often (that work is on the offline-translation branch).
import type { Translate } from "./translator";

export type Reason = "busy" | "offline" | "failed";

export class TranslationError extends Error {
  constructor(
    readonly reason: Reason,
    message: string,
  ) {
    super(message);
  }
}

const ADDRESS = "https://translate.googleapis.com/translate_a/single";

// How many translated texts are kept.
const REMEMBERED = 200;

// A request that stalls is given up after this long, so the page can say so.
export const WAIT_MS = 10_000;

// The answer holds the translation in pieces, one for each sentence: [[["猫です。", "It is a cat.", …], …], …].
function joined(answer: unknown): string | undefined {
  const pieces = Array.isArray(answer) ? answer[0] : undefined;
  if (!Array.isArray(pieces)) return undefined;
  return pieces.map((piece) => (Array.isArray(piece) && typeof piece[0] === "string" ? piece[0] : "")).join("");
}

export function google(from: "en" | "tr", to: "ja" | "en", request: typeof fetch = fetch): Translate {
  const known = new Map<string, Promise<string>>();

  async function ask(text: string): Promise<string> {
    const query = new URLSearchParams({ client: "gtx", sl: from, tl: to, dt: "t" });
    let response: Response;
    try {
      // The text goes in the body, where a long one still fits.
      response = await request(`${ADDRESS}?${query}`, {
        method: "POST",
        body: new URLSearchParams({ q: text }),
        signal: AbortSignal.timeout(WAIT_MS),
      });
    } catch (error) {
      if ((error as Error).name === "TimeoutError") throw new TranslationError("busy", "Google Translate did not answer in time");
      throw new TranslationError("offline", `Google Translate could not be reached: ${error}`);
    }
    if (response.status === 429) throw new TranslationError("busy", "Google Translate is busy");
    if (!response.ok) throw new TranslationError("failed", `Google Translate answered ${response.status}`);
    const translation = joined(await response.json().catch(() => undefined));
    if (!translation) throw new TranslationError("failed", "Google Translate gave no translation");
    return translation;
  }

  return async (typed) => {
    const text = typed.trim();
    if (!text) return "";
    let result = known.get(text);
    if (!result) {
      result = ask(text);
      known.set(text, result);
      result.catch(() => known.get(text) === result && known.delete(text));
      if (known.size > REMEMBERED) known.delete(known.keys().next().value!);
    }
    return result;
  };
}
