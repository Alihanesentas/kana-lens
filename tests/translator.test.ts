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

  test("remembers the sentences it translated, so a sign seen again is not translated again", async () => {
    const model = vi.fn(echo);
    const translate = createTranslator(async () => model);
    await translate("猫です。犬です。");
    expect(await translate("犬です。鳥です。")).toBe("en:犬です。 en:鳥です。");
    expect(model.mock.calls).toEqual([["猫です。"], ["犬です。"], ["鳥です。"]]);
  });

  test("translates a sentence asked for twice at the same time only once", async () => {
    const model = vi.fn(echo);
    const translate = createTranslator(async () => model);
    expect(await Promise.all([translate("猫"), translate("猫")])).toEqual(["en:猫", "en:猫"]);
    expect(model).toHaveBeenCalledTimes(1);
  });

  test("does not remember a failed translation", async () => {
    const model = vi.fn(echo).mockRejectedValueOnce(new Error("busy"));
    const translate = createTranslator(async () => model);
    await expect(translate("猫")).rejects.toThrow("busy");
    expect(await translate("猫")).toBe("en:猫");
  });

  test("tells at once the translation of a text whose sentences it already translated", async () => {
    let answer = (_: string) => {};
    const model = vi.fn(echo).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const translate = createTranslator(async () => model);
    const first = translate("猫です。");
    await vi.waitFor(() => expect(model).toHaveBeenCalled());
    expect(translate.known!("猫です。")).toBeUndefined();
    answer("A cat.");
    await first;
    await translate("犬です。");
    expect(translate.known!("猫です。犬です。")).toBe("A cat. en:犬です。");
    expect(translate.known!("猫です。鳥です。")).toBeUndefined();
  });

  test("forgets the oldest sentences once it holds many", async () => {
    const model = vi.fn(echo);
    const translate = createTranslator(async () => model);
    for (let i = 0; i <= 500; i++) await translate(`猫${i}`);
    await translate("猫0");
    await translate("猫500");
    expect(model).toHaveBeenCalledTimes(502);
  });
});

describe("the translator in a worker", () => {
  function fake() {
    const sent: { id: number; text: string }[] = [];
    const worker: WorkerLike = { postMessage: (m) => void sent.push(m as { id: number; text: string }), onmessage: null, onerror: null };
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
