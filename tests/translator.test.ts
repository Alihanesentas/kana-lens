import { describe, expect, test, vi } from "vitest";
import { createTranslator, workerTranslator, type WorkerLike } from "../src/translator";

const echo = async (text: string) => `en:${text}`;

describe("the translator", () => {
  test("loads the model only when first used, and only once", async () => {
    const load = vi.fn(async () => echo);
    const translate = createTranslator(load);
    expect(load).not.toHaveBeenCalled();
    await Promise.all([translate("猫"), translate("犬")]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("translates sentence by sentence, so none is dropped", async () => {
    const translate = createTranslator(async () => echo);
    expect(await translate("雨です。寒い！\n本当？ 猫")).toBe("en:雨です。 en:寒い！ en:本当？ en:猫");
  });

  test("leaves lines without Japanese as they are", async () => {
    const model = vi.fn(echo);
    const translate = createTranslator(async () => model);
    expect(await translate("TEL 098-988\n猫\n7:00 (L.O.)")).toBe("TEL 098-988 en:猫 7:00 (L.O.)");
    expect(model.mock.calls).toEqual([["猫"]]);
  });

  test("tries loading again after a failure", async () => {
    const load = vi.fn(async () => echo).mockRejectedValueOnce(new Error("offline"));
    const translate = createTranslator(load);
    await expect(translate("猫")).rejects.toThrow("offline");
    expect(await translate("猫")).toBe("en:猫");
  });
});

describe("the translator in a worker", () => {
  function fake() {
    const sent: { id: number; text: string }[] = [];
    const worker: WorkerLike = { postMessage: (m) => void sent.push(m), onmessage: null, onerror: null };
    const create = vi.fn(() => worker);
    const reply = (data: object) => worker.onmessage!({ data } as MessageEvent);
    return { worker, create, sent, reply };
  }

  test("matches each answer to its request", async () => {
    const { create, sent, reply } = fake();
    const translate = workerTranslator(create);
    const first = translate("猫");
    const second = translate("犬");
    reply({ id: sent[1].id, result: "dog" });
    reply({ id: sent[0].id, result: "cat" });
    expect(await Promise.all([first, second])).toEqual(["cat", "dog"]);
  });

  test("passes on a model error", async () => {
    const { create, sent, reply } = fake();
    const result = workerTranslator(create)("猫");
    reply({ id: sent[0].id, error: "no memory" });
    await expect(result).rejects.toThrow("no memory");
  });

  test("fails what is waiting when the worker crashes, then starts a new one", async () => {
    const { worker, create } = fake();
    const translate = workerTranslator(create);
    const result = translate("猫");
    worker.onerror!({ message: "crashed" } as ErrorEvent);
    await expect(result).rejects.toThrow("crashed");
    void translate("犬");
    expect(create).toHaveBeenCalledTimes(2);
  });
});
