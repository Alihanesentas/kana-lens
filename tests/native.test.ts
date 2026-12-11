// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { androidFiles, Language, nativeTranslator, phoneVoice } from "../src/native";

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

describe("saving a file on Android", () => {
  test("hands the file to Android, which asks where to keep it", async () => {
    const save = vi.fn(async (_: { name: string; text: string; type: string }) => {});
    await androidFiles({ save })("words.txt", "猫", "text/plain");
    expect(save).toHaveBeenCalledWith({ name: "words.txt", text: "猫", type: "text/plain" });
  });

  test("takes no place being chosen as a change of mind, not a failure", async () => {
    const cancelled = Object.assign(new Error("No place was chosen"), { code: "CANCELLED" });
    await expect(androidFiles({ save: async () => Promise.reject(cancelled) })("a.txt", "", "text/plain")).resolves.toBeUndefined();
    await expect(androidFiles({ save: async () => Promise.reject(new Error("disk full")) })("a.txt", "", "text/plain")).rejects.toThrow("disk full");
  });
});

describe("the voice run by the phone", () => {
  const base64 = (samples: number[]) => btoa(String.fromCharCode(...new Uint8Array(new Float32Array(samples).buffer)));

  const stop = async (_: { id: number }) => {};

  test("hands the phone the parts to say and reads back its samples", async () => {
    const say = vi.fn(async (_: { parts: number[][]; id: number }) => ({ samples: base64([0.5, -0.25, 0]) }));
    const samples = await phoneVoice({ say, stop })([[0, 43, 0]]);
    expect(say).toHaveBeenCalledWith({ parts: [[0, 43, 0]], id: expect.any(Number) });
    expect([...samples]).toEqual([0.5, -0.25, 0]);
  });

  test("gives back no samples when there is nothing to say", async () => {
    expect(await phoneVoice({ say: async () => ({ samples: "" }), stop })([])).toHaveLength(0);
  });

  test("asks the phone to stop the word it was told to stop, and only that one", async () => {
    const said: { id: number; done: () => void }[] = [];
    const stopped = vi.fn(stop);
    const say = ({ id }: { id: number }) => new Promise<{ samples: string }>((resolve) => said.push({ id, done: () => resolve({ samples: "" }) }));
    const voice = phoneVoice({ say, stop: stopped });
    const first = new AbortController();
    const second = new AbortController();
    const one = voice([[0, 43, 0]], first.signal);
    const two = voice([[0, 44, 0]], second.signal);
    first.abort();
    expect(stopped.mock.calls).toEqual([[{ id: said[0]!.id }]]);
    expect(said[0]!.id).not.toBe(said[1]!.id);
    said.forEach((call) => call.done());
    await Promise.all([one, two]);
  });

  test("does not ask the phone to stop a word it has already made", async () => {
    const stopped = vi.fn(stop);
    const done = new AbortController();
    await phoneVoice({ say: async () => ({ samples: "" }), stop: stopped })([[0, 43, 0]], done.signal);
    done.abort();
    expect(stopped).not.toHaveBeenCalled();
  });
});
