import { describe, expect, test, vi } from "vitest";
import { findVoicevox, voicevoxSpeech, type Player } from "../src/speech";

const settle = () => new Promise((resolve) => setTimeout(resolve));

function engine(fail = false) {
  const calls: string[] = [];
  const fetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const path = String(url);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    if (fail) throw new Error("offline");
    if (path.includes("/audio_query")) return new Response(JSON.stringify({ speedScale: 1 }));
    return new Response(new Blob(["wav"]));
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

function player(): Player & { played: Blob[]; stops: number } {
  const p = { played: [] as Blob[], stops: 0, play: (audio: Blob) => void p.played.push(audio), stop: () => void p.stops++ };
  return p;
}

describe("speaking with VOICEVOX", () => {
  test("asks the engine for the sound of the text and plays it", async () => {
    const { fetch, calls } = engine();
    const out = player();
    voicevoxSpeech({ url: "http://vv", speaker: 14, fetch, player: out })("猫");
    await settle();
    expect(calls).toEqual([
      `POST http://vv/audio_query?text=${encodeURIComponent("猫")}&speaker=14`,
      "POST http://vv/synthesis?speaker=14",
    ]);
    expect(out.played).toHaveLength(1);
  });

  test("reads a little slower than normal", async () => {
    const { fetch } = engine();
    voicevoxSpeech({ url: "http://vv", speaker: 14, fetch, player: player() })("猫");
    await settle();
    const body = JSON.parse(String(vi.mocked(fetch).mock.calls[1]![1]!.body));
    expect(body.speedScale).toBe(0.9);
  });

  test("remembers a sound it already made", async () => {
    const { fetch, calls } = engine();
    const out = player();
    const speak = voicevoxSpeech({ url: "http://vv", speaker: 14, fetch, player: out });
    speak("猫");
    await settle();
    speak("猫");
    await settle();
    expect(calls).toHaveLength(2);
    expect(out.played).toHaveLength(2);
  });

  test("stops the sound still playing", async () => {
    const { fetch } = engine();
    const out = player();
    const speak = voicevoxSpeech({ url: "http://vv", speaker: 14, fetch, player: out });
    speak("猫");
    await settle();
    speak("犬");
    expect(out.stops).toBe(2);
  });

  test("plays only the newest of two slow answers", async () => {
    const { fetch } = engine();
    const out = player();
    const speak = voicevoxSpeech({ url: "http://vv", speaker: 14, fetch, player: out });
    speak("猫");
    speak("犬");
    await settle();
    await settle();
    expect(out.played).toHaveLength(1);
  });

  test("uses the other voice when the engine fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fallback = vi.fn();
    voicevoxSpeech({ url: "http://vv", speaker: 14, fetch: engine(true).fetch, player: player(), fallback })("猫");
    await settle();
    expect(fallback).toHaveBeenCalledWith("猫");
    vi.restoreAllMocks();
  });
});

describe("finding VOICEVOX", () => {
  const speakers = (list: unknown) => vi.fn(async () => new Response(JSON.stringify(list))) as unknown as typeof fetch;
  const style = (name: string, id: number) => ({ name, id });

  test("picks the calm voice by its name", async () => {
    const list = [
      { name: "ずんだもん", styles: [style("ノーマル", 3)] },
      { name: "冥鳴ひまり", styles: [style("ノーマル", 14)] },
    ];
    expect(await findVoicevox("http://vv", speakers(list))).toEqual({ speaker: 14, name: "冥鳴ひまり" });
  });

  test("takes the normal style of the first voice when that one is missing", async () => {
    const list = [{ name: "ずんだもん", styles: [style("あまあま", 1), style("ノーマル", 3)] }];
    expect(await findVoicevox("http://vv", speakers(list))).toEqual({ speaker: 3, name: "ずんだもん" });
  });

  test("is undefined when nothing runs there", async () => {
    expect(await findVoicevox("http://vv", engine(true).fetch)).toBeUndefined();
  });
});
