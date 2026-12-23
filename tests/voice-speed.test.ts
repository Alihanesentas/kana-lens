// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { listenButton } from "../src/dom";
import { audioPlayer } from "../src/speech";
import { slowerAgain } from "../src/voice-speed";

describe("listening again", () => {
  beforeEach(() => void vi.useFakeTimers({ now: 1000 }));
  afterEach(() => void vi.useRealTimers());

  const listen = () => {
    const heard: [string, number][] = [];
    const voice = slowerAgain((text) => void heard.push([text, voice.rate()]));
    return { voice, heard };
  };

  test("plays the same words slowly, then at full speed again", () => {
    const { voice, heard } = listen();
    ["猫", "猫", "猫"].forEach((text) => voice.speak(text));
    expect(heard).toEqual([["猫", 1], ["猫", 0.65], ["猫", 1]]);
  });

  test("starts other words at full speed", () => {
    const { voice, heard } = listen();
    ["猫", "猫", "犬", "猫"].forEach((text) => voice.speak(text));
    expect(heard.map(([, rate]) => rate)).toEqual([1, 0.65, 1, 1]);
  });

  test("starts over after a while", () => {
    const { voice, heard } = listen();
    voice.speak("猫");
    vi.advanceTimersByTime(31_000);
    voice.speak("猫");
    expect(heard[1]).toEqual(["猫", 1]);
  });

  test("still lets sounds be made ahead", () => {
    const prepare = vi.fn();
    const speak = Object.assign(vi.fn((_: string) => {}), { prepare });
    slowerAgain(speak).speak.prepare!(["猫"]);
    expect(prepare).toHaveBeenCalledWith(["猫"]);
    expect(slowerAgain(() => {}).speak.prepare).toBeUndefined();
  });
});

describe("the player", () => {
  test("plays at the speed asked for, keeping the pitch", () => {
    const made: { playbackRate: number; preservesPitch: boolean; play: () => Promise<void>; pause: () => void; src: string }[] = [];
    vi.stubGlobal("Audio", class {
      playbackRate = 1;
      preservesPitch = false;
      src: string;
      constructor(src: string) {
        this.src = src;
        made.push(this);
      }
      play = async () => {};
      pause = () => {};
    });
    let rate = 1;
    const player = audioPlayer(() => rate);
    player.play(new Blob(["a"]));
    rate = 0.65;
    player.play(new Blob(["a"]));
    expect(made.map((a) => a.playbackRate)).toEqual([1, 0.65]);
    expect(made[1]!.preservesPitch).toBe(true);
    vi.unstubAllGlobals();
  });
});

test("the listen button tells of it", () => {
  const button = listenButton(() => {}, "猫", "Listen to 猫");
  expect(button.getAttribute("aria-label")).toBe("Listen to 猫");
  expect(button.title).toBe("Listen to 猫. Press again for slower.");
});
