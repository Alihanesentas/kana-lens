import { describe, expect, test, vi } from "vitest";
import { bundledVoice } from "../src/voice";

const settle = () => new Promise((resolve) => setTimeout(resolve));

function player() {
  const p = { played: [] as Blob[], stops: 0, play: (audio: Blob) => void p.played.push(audio), stop: () => void p.stops++ };
  return p;
}

describe("the bundled voice", () => {
  const sound = (text: string) => new Blob([text]);

  test("loads only when first asked to speak, and only once", async () => {
    const synthesize = vi.fn(async (text: string) => sound(text));
    const load = vi.fn(async () => synthesize);
    const speak = bundledVoice({ load, player: player() });
    expect(load).not.toHaveBeenCalled();
    speak("猫");
    speak("犬");
    await settle();
    expect(load).toHaveBeenCalledOnce();
    expect(synthesize.mock.calls).toEqual([["猫"], ["犬"]]);
  });

  test("plays only the newest word", async () => {
    const out = player();
    const speak = bundledVoice({ load: async () => async (text) => sound(text), player: out });
    speak("猫");
    speak("犬");
    await settle();
    expect(out.played).toHaveLength(1);
    expect(await out.played[0]!.text()).toBe("犬");
  });

  test("makes a word once and plays it again from memory", async () => {
    const synthesize = vi.fn(async (text: string) => sound(text));
    const out = player();
    const speak = bundledVoice({ load: async () => synthesize, player: out });
    speak("猫");
    await settle();
    speak("猫");
    await settle();
    expect(synthesize).toHaveBeenCalledOnce();
    expect(out.played).toHaveLength(2);
  });

  test("tries loading again after a failure, and says so", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = vi.fn();
    const load = vi.fn(async () => async (text: string) => sound(text)).mockRejectedValueOnce(new Error("no memory"));
    const out = player();
    const speak = bundledVoice({ load, player: out, failed });
    speak("猫");
    await settle();
    expect(failed).toHaveBeenCalledOnce();
    speak("猫");
    await settle();
    expect(out.played).toHaveLength(1);
    vi.restoreAllMocks();
  });

  test("says when it is getting ready the first time", async () => {
    const loading = vi.fn();
    let ready = () => {};
    const speak = bundledVoice({
      load: () => new Promise((resolve) => (ready = () => resolve(async (text) => sound(text)))),
      player: player(),
      loading,
    });
    speak("猫");
    expect(loading).toHaveBeenCalledWith(true);
    ready();
    await settle();
    expect(loading).toHaveBeenLastCalledWith(false);
  });
});

describe("the sounds kept in memory", () => {
  test("are only the most recent ones, so a long session does not fill the memory", async () => {
    const synthesize = vi.fn(async (text: string) => new Blob([text]));
    const speak = bundledVoice({ load: async () => synthesize, player: player(), keep: 2 });
    for (const text of ["一", "二", "一", "三", "一", "二"]) {
      speak(text);
      await settle();
    }
    // 一 stays as it is heard again; 二 has to be made again after 三 pushed it out.
    expect(synthesize.mock.calls.map(([text]) => text)).toEqual(["一", "二", "三", "二"]);
  });
});
