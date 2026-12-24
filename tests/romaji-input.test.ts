import { describe, expect, test, vi } from "vitest";
import type { Entry } from "../src/dictionary";
import { romajiToKana, wordsForKana } from "../src/romaji-input";

describe("romaji typed in place of kana", () => {
  test("becomes hiragana", () => {
    expect(romajiToKana("taberu")).toBe("たべる");
    expect(romajiToKana("neko")).toBe("ねこ");
    expect(romajiToKana("Fujisan")).toBe("ふじさん");
  });

  test("may be spelled in either common way", () => {
    expect(romajiToKana("sushi")).toBe("すし");
    expect(romajiToKana("susi")).toBe("すし");
    expect(romajiToKana("tsuchi")).toBe("つち");
    expect(romajiToKana("tuti")).toBe("つち");
    expect(romajiToKana("jisho")).toBe("じしょ");
    expect(romajiToKana("zisyo")).toBe("じしょ");
  });

  test("keeps a small ya, yu or yo with the kana before it", () => {
    expect(romajiToKana("kyou")).toBe("きょう");
    expect(romajiToKana("ryokou")).toBe("りょこう");
    expect(romajiToKana("ocha")).toBe("おちゃ");
  });

  test("writes a doubled consonant with a small tsu", () => {
    expect(romajiToKana("kitte")).toBe("きって");
    expect(romajiToKana("zasshi")).toBe("ざっし");
    expect(romajiToKana("matcha")).toBe("まっちゃ");
    expect(romajiToKana("macchi")).toBe("まっち");
  });

  test("tells ん from the na row", () => {
    expect(romajiToKana("hon")).toBe("ほん");
    expect(romajiToKana("konnichiwa")).toBe("こんにちわ");
    expect(romajiToKana("kin'en")).toBe("きんえん");
    expect(romajiToKana("kinen")).toBe("きねん");
    expect(romajiToKana("onna")).toBe("おんな");
    expect(romajiToKana("shimbun")).toBe("しんぶん");
  });

  test("writes long vowels marked with a line, a hat or a dash", () => {
    expect(romajiToKana("tōkyō")).toBe("とうきょう");
    expect(romajiToKana("kôhî")).toBe("こうひい");
    expect(romajiToKana("ko-hi-")).toBe("こーひー");
  });

  test("writes the particles as they are spelled in kana", () => {
    expect(romajiToKana("watashi wa neko o mimasu")).toBe("わたしはねこをみます");
    expect(romajiToKana("nihon e ikimasu.")).toBe("にほんへいきます。");
  });

  test("is not made of what cannot be Japanese", () => {
    expect(romajiToKana("hello")).toBeUndefined();
    expect(romajiToKana("coffee shop")).toBeUndefined();
    expect(romajiToKana("b")).toBeUndefined();
    expect(romajiToKana("")).toBeUndefined();
    expect(romajiToKana("...")).toBeUndefined();
    expect(romajiToKana("3")).toBeUndefined();
    expect(romajiToKana("猫 neko")).toBeUndefined();
    expect(romajiToKana("neko\ninu")).toBeUndefined();
  });
});

describe("words for kana", () => {
  const entries: Record<string, Entry[]> = {
    はし: [
      { kanji: ["嘴"], kana: ["はし"], meanings: ["beak"] },
      { kanji: ["橋"], kana: ["はし"], meanings: ["bridge"] },
    ],
    コーヒー: [{ kanji: [], kana: ["コーヒー"], meanings: ["coffee"] }],
    ペン: [{ kanji: [], kana: ["ペン"], meanings: ["pen"] }],
  };
  const lookup = (kana: string) => entries[kana] ?? [];
  const meanings = (kana: string) => wordsForKana(kana, lookup, (c) => ({ 橋: 400 })[c]).map((e) => e.meanings[0]);

  test("put the more common ones first", () => {
    expect(meanings("はし")).toEqual(["bridge", "beak"]);
  });

  test("include loanwords, however their long vowels are typed", () => {
    expect(meanings("ぺん")).toEqual(["pen"]);
    expect(meanings("こーひー")).toEqual(["coffee"]);
    expect(meanings("こうひい")).toEqual(["coffee"]);
    expect(meanings("こおひい")).toEqual(["coffee"]);
  });

  test("write a loanword in katakana, not in the kanji hardly anyone uses", () => {
    const coffee = [{ kanji: ["珈琲"], kana: ["コーヒー"], meanings: ["coffee"] }];
    const found = wordsForKana("こーひー", (kana) => (kana === "コーヒー" ? coffee : []));
    expect(found).toEqual([{ kanji: [], kana: ["コーヒー"], meanings: ["coffee"] }]);
  });

  test("include loanwords with sounds Japanese borrowed: ti, di and wo", () => {
    const loan = (kana: string) => ({ kanji: [], kana: [kana], meanings: [kana] });
    const list = ["パーティー", "メディア", "ウォン", "ウィーク"].map(loan);
    const find = (kana: string) => wordsForKana(kana, (k) => list.filter((e) => e.kana[0] === k)).map((e) => e.kana[0]);
    expect(find(romajiToKana("paatii")!)).toEqual(["パーティー"]);
    expect(find(romajiToKana("media")!)).toEqual(["メディア"]);
    expect(find(romajiToKana("won")!)).toEqual(["ウォン"]);
    expect(find(romajiToKana("wiiku")!)).toEqual(["ウィーク"]);
  });

  test("are found when their long vowels were typed short, if nothing else fits", () => {
    const list = ["とうきょう", "ラーメン", "コーヒー", "おかあさん"].map((k) => ({ kanji: [], kana: [k], meanings: [k] }));
    const find = (typed: string) => wordsForKana(romajiToKana(typed)!, (k) => list.filter((e) => e.kana[0] === k)).map((e) => e.kana[0]);
    expect(find("tokyo")).toEqual(["とうきょう"]);
    expect(find("ramen")).toEqual(["ラーメン"]);
    expect(find("kohi")).toEqual(["コーヒー"]);
    expect(find("okasan")).toEqual(["おかあさん"]);
  });

  test("are found when ん before a vowel or y was typed without its mark", () => {
    const entry = (kanji: string[], kana: string): Entry => ({ kanji, kana: [kana], meanings: [kana] });
    const words = [entry(["原因"], "げんいん"), entry(["芸人"], "げいにん"), entry(["恋愛"], "れんあい"), entry(["親友"], "しんゆう"), entry(["本屋"], "ほんや"), entry(["記念"], "きねん"), entry(["禁煙"], "きんえん")];
    const find = (kana: string) => words.filter((e) => e.kana[0] === kana);
    const found = (romaji: string) => wordsForKana(romajiToKana(romaji)!, find).map((e) => e.kanji[0]);
    expect(found("genin")).toEqual(["原因"]);
    expect(found("renai")).toEqual(["恋愛"]);
    expect(found("shinyuu")).toEqual(["親友"]);
    expect(found("honya")).toEqual(["本屋"]);
    // What is said as typed comes first.
    expect(found("kinen")).toEqual(["記念", "禁煙"]);
  });

  test("does not guess at the long vowels of a whole sentence", () => {
    const lookup = vi.fn(() => []);
    wordsForKana(romajiToKana("watashi wa mainichi gakkou e ikimasu")!, lookup);
    expect(lookup.mock.calls.length).toBeLessThan(10);
  });

  test("are at most eight, each once", () => {
    const same = Array.from({ length: 12 }, (_, i) => ({ kanji: [], kana: ["か"], meanings: [`${i}`] }));
    expect(wordsForKana("か", () => same)).toHaveLength(8);
  });
});
