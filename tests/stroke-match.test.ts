import { describe, expect, test } from "vitest";
import { judgeStroke, pointsOf, type Point } from "../src/stroke-match";

// 三 from KanjiVG, and the curved hook of 乙.
const THREE = [
  "M23.79,23.67c3.33,0.77,6.61,0.98,9.55,0.72c12.29-1.09,25.41-3.27,38.78-3.84c3.36-0.14,6.63-0.09,9.96,0.4",
  "M28.79,51.92c2.96,0.7,5.84,0.77,8.86,0.42c10.1-1.17,19.98-2.21,32.35-2.9c2.56-0.14,5.13-0.11,7.68,0.21",
  "M13.75,88.25c3.54,0.87,7.9,0.94,11.51,0.63C42,87.5,66.25,84.5,83.38,84.6c4.44,0.02,8.09,0.4,12.37,1.15",
];
const line = (from: Point, to: Point, steps = 10): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);

describe("the points of a stroke", () => {
  test("follow its path from start to end, evenly spaced", () => {
    const points = pointsOf("M10,10c0,0,30,0,30,0C40,10,40,50,40,50");
    expect(points[0]).toEqual([10, 10]);
    expect(points.at(-1)![0]).toBeCloseTo(40);
    expect(points.at(-1)![1]).toBeCloseTo(50);
    const gaps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1.5);
  });

  test("read smooth curves and a second move, as KanjiVG writes them", () => {
    expect(pointsOf("M0,0c0,10,10,20,20,20s20,10,20,20").at(-1)![0]).toBeCloseTo(40);
    expect(pointsOf("M0,0C0,10,10,20,20,20S40,30,40,40").at(-1)![1]).toBeCloseTo(40);
    expect(pointsOf("m5,5c1-1,2-2,3-3")[0]).toEqual([5, 5]);
  });
});

describe("judging a stroke", () => {
  const judge = (drawn: Point[], next = 0) => judgeStroke(drawn, THREE, next);

  test("accepts one drawn about right", () => {
    expect(judge(pointsOf(THREE[0]!))).toEqual({ right: true });
    expect(judge(line([20, 28], [85, 22]))).toEqual({ right: true });
  });

  test("says when it was drawn the other way", () => {
    expect(judge(line([82, 21], [24, 24]))).toEqual({ right: false, reason: "backwards" });
  });

  test("says which stroke it was when the order is wrong", () => {
    expect(judge(line([14, 88], [95, 86]))).toEqual({ right: false, reason: "order", stroke: 2 });
    expect(judge(line([28, 52], [78, 50]))).toEqual({ right: false, reason: "order", stroke: 1 });
  });

  test("does not take a stroke already drawn for the next one", () => {
    expect(judge(line([24, 24], [82, 21]), 1)).toEqual({ right: false, reason: "shape" });
  });

  test("refuses another shape, a stroke far too short and a tap", () => {
    expect(judge(line([50, 10], [50, 90]))).toEqual({ right: false, reason: "shape" });
    expect(judge(line([45, 23], [55, 23]))).toEqual({ right: false, reason: "shape" });
    expect(judge([[50, 22]])).toEqual({ right: false, reason: "shape" });
  });

  test("accepts a dot by its direction, however short", () => {
    const dot = ["M50,15c3.5,1.5,8,6,9,9"];
    expect(judgeStroke(line([49, 14], [60, 26], 3), dot, 0)).toEqual({ right: true });
    expect(judgeStroke(line([60, 26], [49, 14], 3), dot, 0)).toEqual({ right: false, reason: "backwards" });
  });
});
