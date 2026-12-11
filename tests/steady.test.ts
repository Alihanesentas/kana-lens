import { describe, expect, test } from "vitest";
import type { Found } from "../src/ocr";
import { steadier } from "../src/steady";

const at = (text: string, left: number, top = 10): Found => ({ text, box: { left, top, right: left + 50, bottom: top + 20 } });
const texts = (found: Found[]) => found.map((f) => f.text);

describe("steadying the live readings", () => {
  test("shows a text once it was read twice in the last readings", () => {
    const steady = steadier();
    expect(steady([at("猫", 0)])).toEqual([]);
    expect(texts(steady([at("猫", 0)]))).toEqual(["猫"]);
  });

  test("does not show a text read only once in a while", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    for (let i = 0; i < 5; i++) steady([]);
    expect(steady([at("猫", 0)])).toEqual([]);
  });

  test("takes the reading seen most often at a place, not a single misread", () => {
    const steady = steadier();
    steady([at("出口", 0)]);
    steady([at("出口", 1)]);
    expect(texts(steady([at("出囗", 2)]))).toEqual(["出口"]);
  });

  test("on a tie takes the latest reading", () => {
    const steady = steadier();
    steady([at("出囗", 0)]);
    expect(texts(steady([at("出口", 0)]))).toEqual(["出口"]);
  });

  test("keeps signs at different places apart", () => {
    const steady = steadier();
    steady([at("猫", 0), at("犬", 200)]);
    expect(texts(steady([at("猫", 0), at("犬", 200)]))).toEqual(["猫", "犬"]);
  });

  test("follows a sign as the camera moves a little", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    steady([at("猫", 10)]);
    expect(texts(steady([at("猫", 20)]))).toEqual(["猫"]);
  });

  test("draws the box in the middle of where it was read, so it does not shake", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    steady([at("猫", 6)]);
    expect(steady([at("猫", 2)])[0]!.box).toEqual({ left: 2, top: 10, right: 52, bottom: 30 });
  });

  test("keeps a sign through a reading that missed it", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    steady([at("猫", 0)]);
    expect(texts(steady([]))).toEqual(["猫"]);
  });

  test("lets go of a sign no longer in front of the camera", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    steady([at("猫", 0)]);
    for (let i = 0; i < 4; i++) steady([]);
    expect(steady([])).toEqual([]);
  });

  test("lists the signs top to bottom, then left to right", () => {
    const steady = steadier();
    const reading = [at("下", 0, 100), at("右", 200), at("左", 0)];
    steady(reading);
    expect(texts(steady(reading))).toEqual(["左", "右", "下"]);
  });

  test("matches texts without a box by their text", () => {
    const steady = steadier();
    steady([{ text: "猫" }]);
    expect(steady([{ text: "猫" }])).toEqual([{ text: "猫" }]);
  });

  test("starts over when cleared", () => {
    const steady = steadier();
    steady([at("猫", 0)]);
    steady.clear();
    expect(steady([at("猫", 0)])).toEqual([]);
  });
});
