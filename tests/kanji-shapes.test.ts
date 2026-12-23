import { describe, expect, test } from "vitest";
import { kanjiFinder, shapeOf } from "../src/kanji-shapes";
import { pointsOf, type Point } from "../src/stroke-match";

const PATHS: Record<string, string[]> = {
  一: ["M11,54c30,0,60,-2,88,-3"],
  二: ["M30,35c10,0,30,-2,45,-3", "M12,80c20,0,50,-2,85,-3"],
  三: ["M24,24c20,0,40,-3,58,-3", "M29,52c20,0,30,-2,49,-3", "M14,88c30,-1,60,-4,82,-3"],
  十: ["M12,48c30,0,60,-3,85,-3", "M54,12c0,30,0,60,0,86"],
  土: ["M26,42c20,0,40,-2,56,-3", "M54,14c0,30,0,50,0,72", "M12,88c30,0,60,-2,86,-2"],
  士: ["M12,42c30,0,60,-2,86,-3", "M54,14c0,30,0,50,0,72", "M28,88c20,0,40,-2,54,-2"],
};
const FILE = Object.fromEntries(Object.entries(PATHS).map(([char, paths]) => [char, shapeOf(paths)]));
const drawn = (char: string, change: (p: Point) => Point = (p) => p) => PATHS[char]!.map((d) => pointsOf(d).map(change));

describe("the shapes kept of the kanji", () => {
  test("are twelve plain characters for each stroke", () => {
    expect(FILE["三"]).toMatch(/^[0-9A-Za-z_-]{36}$/);
  });
});

describe("finding a kanji by drawing it", () => {
  const find = kanjiFinder(FILE, () => undefined);

  test.each(Object.keys(PATHS))("finds %s first", (char) => {
    expect(find(drawn(char))[0]).toBe(char);
  });

  test("wherever and however large it is drawn", () => {
    expect(find(drawn("土", ([x, y]) => [x * 0.4 + 60, y * 0.4 + 5]))[0]).toBe("土");
    expect(find(drawn("士", ([x, y]) => [x * 0.5, y * 0.5 + 50]))[0]).toBe("士");
  });

  test("also with its strokes in another order or drawn the other way", () => {
    expect(find(drawn("十").reverse())[0]).toBe("十");
    expect(find(drawn("土").map((stroke) => [...stroke].reverse()))[0]).toBe("土");
  });

  test("puts the more common of two alike first and gives as many as asked for", () => {
    const twins = { 甲: FILE["十"]!, 乙: FILE["十"]! };
    expect(kanjiFinder(twins, (c) => (c === "乙" ? 10 : undefined))(drawn("十"))).toEqual(["乙", "甲"]);
    expect(kanjiFinder(twins, () => undefined, 1)(drawn("十"))).toHaveLength(1);
  });

  test("gives nothing for nothing", () => {
    expect(find([])).toEqual([]);
    expect(find([[]])).toEqual([]);
  });
});
