// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { Language, nativeSpeech, nativeTranslator } from "../src/native";

describe("translating with ML Kit", () => {
  const plugin = () => ({
    downloadModel: vi.fn(async (_: { language: string }) => {}),
    translate: vi.fn(async ({ text }: { text: string }) => ({ text: `en:${text}` })),
  });

  test("downloads Japanese once, then translates from Japanese to English", async () => {
    const translation = plugin();
    const translate = nativeTranslator(translation);
    expect(await translate("猫")).toBe("en:猫");
    await translate("犬");
    expect(translation.downloadModel.mock.calls).toEqual([[{ language: "ja" }]]);
    expect(translation.translate).toHaveBeenCalledWith({ text: "犬", sourceLanguage: "ja", targetLanguage: "en" });
  });

  test("translates English into Japanese, also text without Japanese in it", async () => {
    const translation = plugin();
    const translate = nativeTranslator(translation, Language.English, Language.Japanese);
    expect(await translate("I like cats")).toBe("en:I like cats");
    expect(translation.downloadModel.mock.calls).toEqual([[{ language: "ja" }]]);
    expect(translation.translate).toHaveBeenCalledWith({ text: "I like cats", sourceLanguage: "en", targetLanguage: "ja" });
  });

  test("downloads both Turkish and Japanese to turn Turkish into Japanese", async () => {
    const translation = plugin();
    await nativeTranslator(translation, Language.Turkish, Language.Japanese)("kedi");
    expect(translation.downloadModel.mock.calls).toEqual([[{ language: "tr" }], [{ language: "ja" }]]);
    expect(translation.translate).toHaveBeenCalledWith({ text: "kedi", sourceLanguage: "tr", targetLanguage: "ja" });
  });

  test("tries the download again after a failure", async () => {
    const translation = plugin();
    translation.downloadModel.mockRejectedValueOnce(new Error("offline"));
    const translate = nativeTranslator(translation);
    await expect(translate("猫")).rejects.toThrow("offline");
    expect(await translate("猫")).toBe("en:猫");
  });
});

describe("speaking with the phone's voice", () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  test("says the text in Japanese", async () => {
    const voice = { speak: vi.fn(async (_: { text: string }) => {}) };
    nativeSpeech(voice, () => {})("猫");
    expect(voice.speak).toHaveBeenCalledWith({ text: "猫" });
  });

  test("offers a voice when the phone has no Japanese one", async () => {
    const missing = vi.fn();
    const voice = { speak: vi.fn(async () => Promise.reject(Object.assign(new Error("none"), { code: "NO_VOICE" }))) };
    nativeSpeech(voice, missing)("猫");
    await settle();
    expect(missing).toHaveBeenCalledOnce();
  });

  test("only logs other failures", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const missing = vi.fn();
    nativeSpeech({ speak: async () => Promise.reject(new Error("busy")) }, missing)("猫");
    await settle();
    expect(missing).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
