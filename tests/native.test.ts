// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { Language, nativeReader, nativeSpeech, nativeTranslator } from "../src/native";

const photo = new Blob(["abc"], { type: "image/jpeg" });

const cat = { text: "猫", boundingBox: { left: 1, top: 2, right: 30, bottom: 40 } };

function reading(processImage = vi.fn(async (_: { path: string; script: string }) => ({ text: "猫", blocks: [cat] }))) {
  const files = {
    writeFile: vi.fn(async (_: { path: string; data: string }) => ({ uri: "file:///cache/photo" })),
    deleteFile: vi.fn(async () => {}),
  };
  return { files, processImage, read: nativeReader(files, { processImage }) };
}

describe("reading a photo with ML Kit", () => {
  test("hands the photo over as a file and reads it as Japanese", async () => {
    const { files, processImage, read } = reading();
    expect(await read(photo)).toEqual([{ text: "猫", box: { left: 1, top: 2, right: 30, bottom: 40 } }]);
    expect(files.writeFile.mock.calls[0][0].data).toBe(btoa("abc"));
    expect(processImage).toHaveBeenCalledWith({ path: "file:///cache/photo", script: "JAPANESE" });
  });

  test("removes the file, also when reading fails", async () => {
    const { files, read } = reading(
      vi.fn(async () => {
        throw new Error("bad image");
      }),
    );
    await expect(read(photo)).rejects.toThrow("bad image");
    expect(files.deleteFile).toHaveBeenCalledOnce();
  });
});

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
