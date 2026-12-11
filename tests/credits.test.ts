// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";
import { CREDITS, credits } from "../src/credits";

describe("the thanks at the bottom of the page", () => {
  test("names the people and projects the app is built on", () => {
    const text = credits().textContent!;
    for (const name of ["staka", "Kadonox", "Jim Breen", "scriptin", "Ulrich Apel", "Takuya Asano", "Taku Kudo", "Joshua Lochner", "hexgrad", "naptha", "Helsinki-NLP"]) {
      expect(text).toContain(name);
    }
  });

  test("links each project to its own page, opened outside the app", () => {
    const links = [...credits().querySelectorAll("a")];
    expect(links).toHaveLength(CREDITS.length);
    for (const link of links) {
      expect(link.href).toMatch(/^https:\/\//);
      expect(link.target).toBe("_blank");
      expect(link.rel).toBe("noopener noreferrer");
    }
    expect(links.map((l) => l.textContent)).toContain("FuguMT");
  });

  test("says what each one is used for", () => {
    const fugu = [...credits().querySelectorAll("li")].find((li) => li.textContent!.startsWith("FuguMT"))!;
    expect(fugu.textContent).toBe("FuguMT by staka, made ready for the browser by Kadonox: translation between Japanese and English");
  });
});
