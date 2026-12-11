import { describe, expect, test, vi } from "vitest";
import { sentenceSounds } from "../src/phonemes";
import { bundledVoice, loadKokoro, recordedWords, soundIds } from "../src/voice";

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
    expect(synthesize.mock.calls.map(([text]) => text)).toEqual(["猫", "犬"]);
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

describe("Kokoro, with its model run in a worker", () => {
  const cat = async () => (text: string) => (text ? [{ surface: "猫", pronunciation: "ネコ" }] : []);
  const silence = (length: number) => new Float32Array(length);

  test("loads the model before saying the first word, so it is ready when asked", async () => {
    const run = vi.fn(async (_: number[][]) => silence(0));
    await loadKokoro(cat, run);
    expect(run.mock.calls).toEqual([[[]]]);
  });

  test("hands the worker the model's numbers for the sounds, and makes a WAV of what comes back", async () => {
    const run = vi.fn(async (_: number[][]) => silence(10));
    const say = await loadKokoro(cat, run);
    const audio = await say("猫");
    expect(run.mock.lastCall![0]).toEqual([soundIds(sentenceSounds([{ surface: "猫", pronunciation: "ネコ" }]))]);
    expect(audio.type).toBe("audio/wav");
    expect(audio.size).toBe(44 + 10 * 2);
  });

  test("hands the model the signal that stops a word made ahead", async () => {
    const run = vi.fn(async (_: number[][], __?: AbortSignal) => silence(10));
    const say = await loadKokoro(cat, run);
    const stop = new AbortController();
    await say("猫", stop.signal);
    expect(run.mock.lastCall![1]).toBe(stop.signal);
  });

  test("says so when there is nothing to say", async () => {
    const say = await loadKokoro(cat, async () => silence(0));
    await expect(say("")).rejects.toThrow("Nothing to say");
  });
});

describe("words made ahead", () => {
  // A voice whose words are made only when the test says so.
  function slowVoice() {
    const calls: { text: string; signal?: AbortSignal; done: () => void; fail: (error: Error) => void }[] = [];
    const synthesize = vi.fn(
      (text: string, signal?: AbortSignal) =>
        new Promise<Blob>((resolve, reject) => {
          calls.push({ text, signal, done: () => resolve(new Blob([text])), fail: reject });
          signal?.addEventListener("abort", () => reject(new Error("stopped")));
        }),
    );
    const made = () => calls.map((call) => call.text);
    return { synthesize, calls, made };
  }

  test("are made one at a time, in the order they were given", async () => {
    const { synthesize, calls, made } = slowVoice();
    const speak = bundledVoice({ load: async () => synthesize, player: player() });
    speak.prepare!(["一", "二"]);
    await settle();
    expect(made()).toEqual(["一"]);
    calls[0]!.done();
    await settle();
    expect(made()).toEqual(["一", "二"]);
  });

  test("play at once when asked for, without being made again", async () => {
    const { synthesize, calls } = slowVoice();
    const out = player();
    const speak = bundledVoice({ load: async () => synthesize, player: out });
    speak.prepare!(["猫"]);
    await settle();
    calls[0]!.done();
    await settle();
    speak("猫");
    await settle();
    expect(synthesize).toHaveBeenCalledOnce();
    expect(await out.played[0]!.text()).toBe("猫");
  });

  test("give way to a word asked for, which stops the one being made ahead", async () => {
    const { synthesize, calls, made } = slowVoice();
    const out = player();
    const speak = bundledVoice({ load: async () => synthesize, player: out });
    speak.prepare!(["一", "二"]);
    await settle();
    speak("犬");
    await settle();
    expect(calls[0]!.signal?.aborted).toBe(true);
    expect(made()).toEqual(["一", "犬"]);
    calls[1]!.done();
    await settle();
    expect(await out.played[0]!.text()).toBe("犬");
    // The stopped word is made again, before the rest.
    expect(made()).toEqual(["一", "犬", "一"]);
  });

  test("are not stopped when the word being made is the one asked for", async () => {
    const { synthesize, calls, made } = slowVoice();
    const out = player();
    const speak = bundledVoice({ load: async () => synthesize, player: out });
    speak.prepare!(["一", "二"]);
    await settle();
    speak("一");
    speak("犬");
    await settle();
    expect(calls[0]!.signal?.aborted).toBe(false);
    calls[0]!.done();
    await settle();
    expect(made()).toEqual(["一", "犬"]);
  });

  test("are replaced by the words of the next text", async () => {
    const { synthesize, calls, made } = slowVoice();
    const speak = bundledVoice({ load: async () => synthesize, player: player() });
    speak.prepare!(["一", "二", "三"]);
    await settle();
    speak.prepare!(["四"]);
    calls[0]!.done();
    await settle();
    expect(made()).toEqual(["一", "四"]);
  });

  test("skip words already made", async () => {
    const { synthesize, calls, made } = slowVoice();
    const speak = bundledVoice({ load: async () => synthesize, player: player() });
    speak("一");
    await settle();
    calls[0]!.done();
    await settle();
    speak.prepare!(["一", "二"]);
    await settle();
    expect(made()).toEqual(["一", "二"]);
  });

  test("that fail are not reported, and are made again when asked for", async () => {
    const { synthesize, calls, made } = slowVoice();
    const failed = vi.fn();
    const speak = bundledVoice({ load: async () => synthesize, player: player(), failed });
    speak.prepare!(["一"]);
    await settle();
    calls[0]!.fail(new Error("no memory"));
    await settle();
    expect(failed).not.toHaveBeenCalled();
    speak("一");
    await settle();
    expect(made()).toEqual(["一", "一"]);
  });

  test("do not show that the voice is loading", async () => {
    const loading = vi.fn();
    const speak = bundledVoice({ load: async () => async (text) => new Blob([text]), player: player(), loading });
    speak.prepare!(["一"]);
    await settle();
    expect(loading).not.toHaveBeenCalled();
  });
});

describe("words recorded beforehand", () => {
  const cat = async () => (text: string) => (text ? [{ surface: "猫", pronunciation: "ネコ" }] : []);
  const files = (served: Record<string, BodyInit>) =>
    vi.fn(async (url: string) => (url in served ? new Response(served[url]) : new Response(null, { status: 404 })));

  test("play without running the model", async () => {
    const run = vi.fn(async (_: number[][]) => new Float32Array(0));
    const say = await loadKokoro(cat, run, async (sounds) => (sounds === "neko" ? new Blob(["recorded"]) : undefined));
    expect(await (await say("猫")).text()).toBe("recorded");
    expect(run.mock.calls).toEqual([[[]]]);
  });

  test("that cannot be read are made by the model", async () => {
    const run = vi.fn(async (_: number[][]) => new Float32Array(10));
    const say = await loadKokoro(cat, run, async () => Promise.reject(new Error("offline")));
    expect((await say("猫")).type).toBe("audio/wav");
  });

  test("are found by how they are said, from the list of recordings", async () => {
    const fetch = files({ "/voice/words/index.json": JSON.stringify({ neko: 7 }), "/voice/words/7.ogg": "nya" });
    const recorded = recordedWords("/voice/words", fetch);
    const sound = await recorded("neko");
    expect(await sound!.text()).toBe("nya");
    expect(sound!.type).toBe("audio/ogg");
    expect(await recorded("inɯ")).toBeUndefined();
  });

  test("read the list of recordings once", async () => {
    const fetch = files({ "/voice/words/index.json": "{}" });
    const recorded = recordedWords("/voice/words", fetch);
    await recorded("neko");
    await recorded("inɯ");
    expect(fetch.mock.calls.filter(([url]) => url.endsWith("index.json"))).toHaveLength(1);
  });

  test("are none when the app has no recordings", async () => {
    const recorded = recordedWords("/voice/words", files({}));
    expect(await recorded("neko")).toBeUndefined();
  });
});
