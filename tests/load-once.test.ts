import { describe, expect, test, vi } from "vitest";
import { loadOnce } from "../src/load-once";

describe("loading once", () => {
  test("loads when first asked for, and only once", async () => {
    const load = vi.fn(async () => "model");
    const get = loadOnce(load);
    expect(load).not.toHaveBeenCalled();
    expect(await Promise.all([get(), get()])).toEqual(["model", "model"]);
    expect(load).toHaveBeenCalledOnce();
  });

  test("tries again after a failed load", async () => {
    const load = vi.fn(async () => "model").mockRejectedValueOnce(new Error("offline"));
    const get = loadOnce(load);
    await expect(get()).rejects.toThrow("offline");
    expect(await get()).toBe("model");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
