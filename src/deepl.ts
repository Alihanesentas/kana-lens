// English and Turkish are turned into Japanese by DeepL, over the internet. The small models that fit
// on the phone lost what a sentence meant too often (that work is on the offline-translation branch).
// Each person uses their own DeepL API key, which the free plan gives with 500,000 characters a month.
import type { Translate } from "./translator";

// Sends a JSON request and gives back the status and the parsed answer. On Android the request goes
// out natively, as DeepL does not answer requests from a web page; in the browser, through our server.
export type Post = (url: string, headers: Record<string, string>, body: object) => Promise<{ status: number; data: unknown }>;

export type Reason = "key" | "quota" | "busy" | "offline" | "failed";

export class TranslationError extends Error {
  constructor(
    readonly reason: Reason,
    message: string,
  ) {
    super(message);
  }
}

// How many translated texts are kept.
const REMEMBERED = 200;

// Free keys end in ":fx" and have an address of their own.
const address = (key: string) => `https://${key.endsWith(":fx") ? "api-free" : "api"}.deepl.com/v2/translate`;

function failure(status: number): TranslationError {
  if (status === 401 || status === 403) return new TranslationError("key", "DeepL did not accept the key");
  if (status === 456) return new TranslationError("quota", "The DeepL characters of this month are used up");
  if (status === 429) return new TranslationError("busy", "DeepL is busy");
  return new TranslationError("failed", `DeepL answered ${status}`);
}

export function deepl(post: Post, key: () => string | undefined, from: "EN" | "TR", to: "JA" | "EN-US"): Translate {
  const known = new Map<string, Promise<string>>();

  async function ask(text: string, secret: string): Promise<string> {
    let response: { status: number; data: unknown };
    try {
      response = await post(
        address(secret),
        { Authorization: `DeepL-Auth-Key ${secret}`, "Content-Type": "application/json" },
        { text: [text], source_lang: from, target_lang: to },
      );
    } catch (error) {
      throw new TranslationError("offline", `DeepL could not be reached: ${error}`);
    }
    if (response.status !== 200) throw failure(response.status);
    const translation = (response.data as { translations?: { text: string }[] } | undefined)?.translations?.[0]?.text;
    if (translation === undefined) throw new TranslationError("failed", "DeepL gave no translation");
    return translation;
  }

  return async (typed) => {
    const text = typed.trim();
    if (!text) return "";
    const secret = key()?.trim();
    if (!secret) throw new TranslationError("key", "No DeepL key");
    let result = known.get(text);
    if (!result) {
      result = ask(text, secret);
      known.set(text, result);
      result.catch(() => known.get(text) === result && known.delete(text));
      if (known.size > REMEMBERED) known.delete(known.keys().next().value!);
    }
    return result;
  };
}

// In the browser the request goes through our own server (vite.config.ts), as DeepL does not answer
// a web page directly.
export const postThroughServer: Post = async (url, headers, body) => {
  const response = await fetch(url.replace("https://api-free.deepl.com", "/deepl-free").replace("https://api.deepl.com", "/deepl-pro"), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return { status: response.status, data: response.ok ? await response.json() : undefined };
};
