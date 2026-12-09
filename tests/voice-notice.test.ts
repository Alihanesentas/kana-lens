// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { voiceNotice } from "../src/speech";

describe("the notice about a missing voice", () => {
  afterEach(() => document.body.replaceChildren());
  const notices = () => document.querySelectorAll(".notice");

  test("appears once, however often it is asked for", () => {
    const show = voiceNotice(async () => {});
    show();
    show();
    expect(notices()).toHaveLength(1);
    expect(notices()[0]!.textContent).toContain("no Japanese voice");
  });

  test("opens the voice download and goes away", () => {
    const install = vi.fn(async () => {});
    voiceNotice(install)();
    document.querySelector<HTMLButtonElement>(".notice button")!.click();
    expect(install).toHaveBeenCalledOnce();
    expect(notices()).toHaveLength(0);
  });

  test("can be closed", () => {
    voiceNotice(async () => {})();
    [...document.querySelectorAll<HTMLButtonElement>(".notice button")].find((b) => b.textContent === "Not now")!.click();
    expect(notices()).toHaveLength(0);
  });
});
