import { describe, expect, test, vi } from "vitest";
import { googleVoice, pieces, speechAddress, type GetAudio } from "../src/google-voice";

describe("Google's voice", () => {
  test("asks for the Japanese sound of the text, with no key", () => {
    const url = new URL(speechAddress("猫です"));
    expect(url.origin + url.pathname).toBe("https://translate.google.com/translate_tts");
    expect(Object.fromEntries(url.searchParams)).toEqual({ ie: "UTF-8", client: "tw-ob", tl: "ja", q: "猫です" });
  });

  test("gives back the sound as MP3", async () => {
    const get = vi.fn<GetAudio>(async () => new Blob(["mp3"]));
    const sound = await googleVoice(get)("猫");
    expect(sound.type).toBe("audio/mpeg");
    expect(await sound.text()).toBe("mp3");
    expect(get).toHaveBeenCalledTimes(1);
  });

  test("says a long text in pieces, one after another", async () => {
    const get = vi.fn<GetAudio>(async (url) => new Blob([`[${new URL(url).searchParams.get("q")}]`]));
    const text = "猫が好きです。".repeat(30) + "犬も好きです。".repeat(30);
    const sound = await googleVoice(get)(text);
    const said = pieces(text);
    expect(said.length).toBeGreaterThan(2);
    expect(get).toHaveBeenCalledTimes(said.length);
    expect(await sound.text()).toBe(said.map((piece) => `[${piece}]`).join(""));
    expect(said.join("")).toBe(text);
  });

  test("passes the signal on, so a sound no longer wanted can be stopped", async () => {
    const get = vi.fn<GetAudio>(async () => new Blob(["mp3"]));
    const stop = new AbortController();
    await googleVoice(get)("猫", stop.signal);
    expect(get.mock.calls[0]![1]).toBe(stop.signal);
  });

  test("fails when it cannot be reached, so the app can say so", async () => {
    await expect(googleVoice(async () => Promise.reject(new Error("offline")))("猫")).rejects.toThrow("offline");
    await expect(googleVoice(async () => new Blob())(" ")).rejects.toThrow();
  });
});

describe("cutting a text into pieces Google takes", () => {
  test("keeps a short text whole", () => {
    expect(pieces(" 猫です。 ")).toEqual(["猫です。"]);
    expect(pieces("")).toEqual([]);
  });

  test("cuts after the end of a sentence", () => {
    expect(pieces("あいう。えおか。きくけ", 9)).toEqual(["あいう。えおか。", "きくけ"]);
  });

  test("cuts after a comma when a sentence is too long", () => {
    expect(pieces("あいうえ、おかきくけこさし", 8)).toEqual(["あいうえ、", "おかきくけこさし"]);
  });

  test("cuts in the middle only when there is nowhere else", () => {
    expect(pieces("あいうえおかきくけこ", 4)).toEqual(["あいうえ", "おかきく", "けこ"]);
  });

  test("never makes a piece longer than allowed", () => {
    const text = "日本語を勉強しています、毎日少しずつ。".repeat(40);
    for (const piece of pieces(text)) expect(piece.length).toBeLessThanOrEqual(180);
    expect(pieces(text).join("")).toBe(text);
  });
});
