import { describe, expect, test } from "vitest";
import { codeOf, strokesFromKanjiVg } from "../src/strokes";

const svg = `<svg><g id="kvg:StrokePaths_06771">
  <g id="kvg:06771" kvg:element="東">
    <path id="kvg:06771-s2" kvg:type="㇑" d="M26.77,37.86c1,1 2,2 3,3"/>
    <g><path id="kvg:06771-s1" kvg:type="㇐" d="M30.63,25.23c2.36,0.62 4,4 5,5"/></g>
    <path id="kvg:06771-s10" d="M1,2l3,4"/>
  </g></g>
  <g id="kvg:StrokeNumbers_06771" style="font-size:8;fill:#808080">
    <text transform="matrix(1 0 0 1 18.5 40.13)">2</text>
    <text transform="matrix(1 0 0 1 22 26)">1</text>
    <text transform="matrix(1 0 0 1 0.5 1)">10</text>
  </g></svg>`;

describe("reading KanjiVG strokes", () => {
  test("keeps each stroke's path in stroke order", () => {
    expect(strokesFromKanjiVg(svg).paths).toEqual(["M30.63,25.23c2.36,0.62 4,4 5,5", "M26.77,37.86c1,1 2,2 3,3", "M1,2l3,4"]);
  });

  test("keeps where KanjiVG places each stroke number", () => {
    expect(strokesFromKanjiVg(svg).numbers).toEqual([[22, 26], [18.5, 40.13], [0.5, 1]]);
  });

  test("finds no strokes in an empty file", () => {
    expect(strokesFromKanjiVg("<svg></svg>")).toEqual({ paths: [], numbers: [] });
  });
});

describe("naming stroke files", () => {
  test("uses the code point in hex, as KanjiVG does", () => {
    expect(codeOf("東")).toBe("06771");
    expect(codeOf("𠮟")).toBe("20b9f");
  });
});
