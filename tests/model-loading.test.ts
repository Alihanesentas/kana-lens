import { describe, expect, test, vi } from "vitest";
import { loadingReport, type Loading } from "../src/model-loading";

describe("the report of how far the models have loaded", () => {
  function report() {
    const posted: (Loading | null)[] = [];
    let time = 0;
    const loading = loadingReport((state) => void posted.push(state), { every: 250, now: () => time });
    return { loading, posted, wait: (ms: number) => void (time += ms) };
  }

  test("adds up the files of every model being loaded", () => {
    const { loading, posted } = report();
    loading.start(true);
    loading.file("a.onnx", 10, 100);
    expect(posted.at(-1)).toEqual({ loaded: 10, total: 100, downloading: true });
  });

  test("sends news at most every so often, but always the end of a file", () => {
    const { loading, posted, wait } = report();
    loading.start(true);
    loading.file("a.onnx", 10, 100);
    loading.file("b.onnx", 5, 50);
    expect(posted).toHaveLength(2);
    wait(300);
    loading.file("a.onnx", 40, 100);
    expect(posted.at(-1)).toEqual({ loaded: 45, total: 150, downloading: true });
    loading.file("b.onnx", 50, 50);
    expect(posted.at(-1)).toEqual({ loaded: 90, total: 150, downloading: true });
  });

  test("says it is done only once every load has ended", () => {
    const { loading, posted } = report();
    loading.start(false);
    loading.start(true);
    loading.file("a.onnx", 100, 100);
    loading.end();
    expect(posted.at(-1)).not.toBeNull();
    loading.end();
    expect(posted.at(-1)).toBeNull();
  });

  test("starts counting again for a later load", () => {
    const { loading, posted } = report();
    loading.start(false);
    loading.file("a.onnx", 100, 100);
    loading.end();
    loading.start(false);
    expect(posted.at(-1)).toEqual({ loaded: 0, total: 0, downloading: false });
  });

  test("ends a load that failed too", async () => {
    const { loading, posted } = report();
    const failing = vi.fn(async () => {
      throw new Error("offline");
    });
    await expect(loading.during(true, failing)).rejects.toThrow("offline");
    expect(posted.at(-1)).toBeNull();
  });
});
