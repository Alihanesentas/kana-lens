import { describe, expect, test, vi } from "vitest";
import { google, TranslationError } from "../src/google";

const answer = (...pieces: [string, string][]) =>
  new Response(JSON.stringify([pieces.map(([to, from]) => [to, from, null, null, 10]), null, "en"]), { status: 200 });

describe("translating with Google Translate", () => {
  test("sends the text without a key and hands back the translation", async () => {
    const request = vi.fn<typeof fetch>(async () => answer(["猫が好きです。", "I like cats."]));
    expect(await google("en", "ja", request)("I like cats.")).toBe("猫が好きです。");
    const [url, init] = request.mock.calls[0]!;
    const sent = new URL(String(url));
    expect(sent.origin + sent.pathname).toBe("https://translate.googleapis.com/translate_a/single");
    expect(Object.fromEntries(sent.searchParams)).toEqual({ client: "gtx", sl: "en", tl: "ja", dt: "t" });
    expect(init!.method).toBe("POST");
    expect(init!.signal).toBeInstanceOf(AbortSignal);
    expect((init!.body as URLSearchParams).get("q")).toBe("I like cats.");
  });

  test("puts back together a translation given sentence by sentence", async () => {
    const request = vi.fn<typeof fetch>(async () => answer(["疲れた。", "I'm tired. "], ["家に帰ろう！", "Let's go home!"]));
    expect(await google("en", "ja", request)("I'm tired. Let's go home!")).toBe("疲れた。家に帰ろう！");
  });

  test("turns Turkish into English as well", async () => {
    const request = vi.fn<typeof fetch>(async () => answer(["cat", "kedi"]));
    expect(await google("tr", "en", request)("kedi")).toBe("cat");
    expect(new URL(String(request.mock.calls[0]![0])).searchParams.get("sl")).toBe("tr");
  });

  test("asks only once for a text it has already translated", async () => {
    const request = vi.fn<typeof fetch>(async () => answer(["猫", "cat"]));
    const translate = google("en", "ja", request);
    expect(await translate("cat")).toBe("猫");
    expect(await translate(" cat ")).toBe("猫");
    expect(request).toHaveBeenCalledTimes(1);
  });

  test("asks again after a failure", async () => {
    const request = vi.fn<typeof fetch>(async () => answer(["猫", "cat"])).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const translate = google("en", "ja", request);
    await expect(translate("cat")).rejects.toThrow();
    expect(await translate("cat")).toBe("猫");
  });

  test("needs nothing for an empty text", async () => {
    const request = vi.fn<typeof fetch>();
    expect(await google("en", "ja", request)("  ")).toBe("");
    expect(request).not.toHaveBeenCalled();
  });

  async function reason(request: typeof fetch) {
    try {
      await google("en", "ja", request)("cat");
    } catch (error) {
      return error instanceof TranslationError ? error.reason : "not a TranslationError";
    }
    return "no error";
  }

  test("says why it failed", async () => {
    expect(await reason(async () => Promise.reject(new TypeError("Failed to fetch")))).toBe("offline");
    expect(await reason(async () => Promise.reject(new DOMException("timed out", "TimeoutError")))).toBe("busy");
    expect(await reason(async () => new Response("", { status: 429 }))).toBe("busy");
    expect(await reason(async () => new Response("", { status: 500 }))).toBe("failed");
    expect(await reason(async () => new Response("<html>", { status: 200 }))).toBe("failed");
    expect(await reason(async () => new Response("[[]]", { status: 200 }))).toBe("failed");
  });
});
