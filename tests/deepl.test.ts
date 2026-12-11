import { describe, expect, test, vi } from "vitest";
import { deepl, TranslationError, type Post } from "../src/deepl";

const answer = (text: string) => ({ status: 200, data: { translations: [{ detected_source_language: "EN", text }] } });

describe("translating with DeepL", () => {
  test("sends the text with the key and hands back the translation", async () => {
    const post = vi.fn<Post>(async () => answer("猫が好きです。"));
    const translate = deepl(post, () => "abc:fx", "EN", "JA");
    expect(await translate("I like cats.")).toBe("猫が好きです。");
    expect(post).toHaveBeenCalledWith(
      "https://api-free.deepl.com/v2/translate",
      { Authorization: "DeepL-Auth-Key abc:fx", "Content-Type": "application/json" },
      { text: ["I like cats."], source_lang: "EN", target_lang: "JA" },
    );
  });

  test("sends a paid key to the paid address", async () => {
    const post = vi.fn<Post>(async () => answer("猫"));
    await deepl(post, () => "paid-key", "TR", "JA")("kedi");
    expect(post.mock.calls[0]![0]).toBe("https://api.deepl.com/v2/translate");
    expect(post.mock.calls[0]![2]).toEqual({ text: ["kedi"], source_lang: "TR", target_lang: "JA" });
  });

  test("sends the whole text at once, so DeepL sees each sentence with the others", async () => {
    const post = vi.fn<Post>(async () => answer("…"));
    await deepl(post, () => "k:fx", "EN", "JA")("I'm tired. Let's go home!");
    expect(post.mock.calls[0]![2]).toMatchObject({ text: ["I'm tired. Let's go home!"] });
  });

  test("asks only once for a text it has already translated", async () => {
    const post = vi.fn<Post>(async () => answer("猫"));
    const translate = deepl(post, () => "k:fx", "EN", "JA");
    await translate("cat");
    await translate(" cat ");
    expect(post).toHaveBeenCalledTimes(1);
  });

  test("asks again after a failure", async () => {
    const post = vi.fn<Post>(async () => answer("猫")).mockRejectedValueOnce(new Error("Unable to resolve host"));
    const translate = deepl(post, () => "k:fx", "EN", "JA");
    await expect(translate("cat")).rejects.toThrow();
    expect(await translate("cat")).toBe("猫");
  });

  test("needs nothing for an empty text", async () => {
    const post = vi.fn<Post>();
    expect(await deepl(post, () => undefined, "EN", "JA")("  ")).toBe("");
    expect(post).not.toHaveBeenCalled();
  });

  async function reason(post: Post, key = "k:fx") {
    try {
      await deepl(post, () => key, "EN", "JA")("cat");
    } catch (error) {
      return error instanceof TranslationError ? error.reason : "not a TranslationError";
    }
    return "no error";
  }

  test("says why it failed", async () => {
    expect(await reason(vi.fn(), "")).toBe("key");
    expect(await reason(vi.fn(), "  ")).toBe("key");
    expect(await reason(async () => ({ status: 403, data: undefined }))).toBe("key");
    expect(await reason(async () => ({ status: 456, data: undefined }))).toBe("quota");
    expect(await reason(async () => ({ status: 429, data: undefined }))).toBe("busy");
    expect(await reason(async () => ({ status: 500, data: undefined }))).toBe("failed");
    expect(await reason(async () => Promise.reject(new Error("Unable to resolve host")))).toBe("offline");
  });
});
