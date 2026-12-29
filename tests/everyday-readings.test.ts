import { beforeAll, describe, expect, test } from "vitest";
import { everydayReadings } from "../src/everyday-readings";
import { loadWordSplitter, type Word } from "../src/words";

let split: (text: string) => Word[];

beforeAll(async () => {
  split = await loadWordSplitter("node_modules/kuromoji/dict");
}, 30_000);

const readings = (text: string) => split(text).map((w) => w.reading).join(" ");

describe("words the word splitter reads in a way hardly anyone says them", () => {
  test.each([
    ["日本", "ニホン"],
    ["日本人", "ニホンジン"],
    ["日本の車", "ニホン ノ クルマ"],
    ["出口", "デグチ"],
    ["大勢", "オオゼイ"],
    ["明後日", "アサッテ"],
    ["他の人", "ホカ ノ ヒト"],
    ["この間", "コノアイダ"],
    ["その間", "ソノアイダ"],
    ["京都と大阪の間", "キョウト ト オオサカ ノ アイダ"],
    ["この辺", "コノ ヘン"],
    ["何色", "ナニ イロ"],
    ["入り口", "イリグチ"],
    ["一日中雨が降る", "イチニチジュウ アメ ガ フル"],
    ["上下", "ジョウゲ"],
    ["何時", "ナンジ"],
    ["通帳", "ツウチョウ"],
    ["行き先", "イキサキ"],
    ["過ぎる", "スギル"],
    ["割る", "ワル"],
    ["帽子を被って", "ボウシ ヲ カブッテ"],
    ["帽子を被ります", "ボウシ ヲ カブリ マス"],
    ["大きな損害を被った", "オオキナ ソンガイ ヲ コウムッタ"],
    ["被害を被る", "ヒガイ ヲ コウムル"],
    ["恩恵を被ります", "オンケイ ヲ コウムリ マス"],
    ["先々週", "センセン シュウ"],
    ["先々月", "センセン ゲツ"],
    ["食事の後に飲む", "ショクジ ノ アト ニ ノム"],
    ["食べた後", "タベ タ アト"],
    ["この後", "コノ アト"],
    ["5年後", "ゴネン ゴ"],
    ["その後", "ソノゴ"],
    ["破れる", "ヤブレル"],
    ["荷物を預ける", "ニモツ ヲ アズケル"],
    ["預けました", "アズケ マシ タ"],
  ])("%s", (text, reading) => {
    expect(readings(text)).toBe(reading);
  });

  test("romaji follows", () => {
    expect(split("日本")[0]).toMatchObject({ romaji: "nihon", spoken: "ニホン" });
  });

  test("leaves a name that is said ニッポン, and 他 inside another word", () => {
    expect(readings("日本銀行")).toBe("ニッポンギンコウ");
    expect(readings("他人")).toBe("タニン");
    expect(readings("他社")).toBe("タシャ");
    expect(readings("日本語")).toBe("ニホンゴ");
  });
});

describe("来られる", () => {
  test.each([
    ["明日来られますか", ["来 コ 来る", "られ ラレ られる"]],
    ["先生が来られる", ["来 コ 来る", "られる ラレル られる"]],
    ["来られて嬉しい", ["来 コ 来る", "られ ラレ られる"]],
    ["来られない", ["来 コ 来る", "られ ラレ られる"]],
  ])("is 来る and られる in %s", (text, expected) => {
    const words = split(text);
    const at = words.findIndex((w) => w.surface.startsWith("来"));
    expect(words.slice(at, at + 2).map((w) => `${w.surface} ${w.reading} ${w.base}`)).toEqual(expected);
    expect(words.map((w) => w.surface).join("")).toBe(text);
    expect(words[at]!.conjugation).toBe("カ変・来ル");
  });

  test("leaves the る of another verb alone", () => {
    expect(readings("雨に降られる")).toBe("アメ ニ フラ レル");
  });
});

describe("何", () => {
  test.each([
    ["これは何ですか", "コレ ハ ナン デス カ"],
    ["何の本", "ナン ノ ホン"],
    ["何という名前", "ナン トイウ ナマエ"],
    ["何でもいい", "ナン デモ イイ"],
    ["何曜日", "ナンヨウビ"],
    ["何月何日", "ナンガツ ナンニチ"],
  ])("is ナン in %s", (text, reading) => {
    expect(readings(text)).toBe(reading);
  });

  test.each([
    ["何をしますか", "ナニ"],
    ["何が", "ナニ"],
    ["何も", "ナニ"],
    ["何に使う", "ナニ"],
    ["何か", "ナニ"],
    ["何色", "ナニ"],
    ["何", "ナニ"],
  ])("is ナニ in %s", (text, reading) => {
    expect(split(text)[0]!.reading).toBe(reading);
  });
});

describe("things counted with 何", () => {
  test.each([
    ["鉛筆が何本ありますか", "エンピツ ガ ナン ボン アリ マス カ"],
    ["何杯", "ナン バイ"],
    ["何匹", "ナン ビキ"],
    ["何百人", "ナン ビャク ニン"],
    ["何千円", "ナン ゼン エン"],
    ["何分待つ", "ナンプン マツ"],
    ["何時何分", "ナン ジ ナン プン"],
    ["何枚", "ナン マイ"],
    ["何名様ですか", "ナン メイ サマ デス カ"],
    ["何種類", "ナン シュルイ"],
  ])("%s", (text, reading) => {
    expect(readings(text)).toBe(reading);
  });

  test.each([
    ["何回", "ナン カイ"],
    ["何人", "ナン ニン"],
    ["数本", "スウ ホン"],
    ["数分", "スウ フン"],
    ["何分よろしくお願いします", "ナニブン ヨロシク オネガイ シ マス"],
  ])("%s keeps its sound", (text, reading) => {
    expect(readings(text)).toBe(reading);
  });
});

describe("中 after a time or a place", () => {
  test.each([
    ["一日中", "ジュウ"],
    ["今日中", "ジュウ"],
    ["日本中", "ジュウ"],
    ["午前中", "チュウ"],
    ["会議中", "チュウ"],
    ["三日中", "チュウ"],
    ["日中", "チュウ"],
  ])("%s", (text, reading) => {
    expect(split(text).at(-1)!.reading).toBe(reading);
  });

  test("一日中 also when 一日 is one word", () => {
    const token = (surface_form: string, reading: string) => ({ surface_form, reading }) as Parameters<typeof everydayReadings>[0][number];
    expect(everydayReadings([token("一日", "イチニチ"), token("中", "チュウ")])[1]!.reading).toBe("ジュウ");
  });

  test("is なか on its own", () => {
    expect(readings("家の中")).toBe("イエ ノ ナカ");
  });
});

describe("a day of the week given by its first kanji", () => {
  const days = (text: string) => split(text).filter((w) => /^[月火水木金土日祝]$/.test(w.surface)).map((w) => w.reading).join(" ");

  test.each([
    ["12月24日(木)", "モク"],
    ["12/24（木）18:00", "モク"],
    ["1月9日(金)", "キン"],
    ["毎週(月)", "ゲツ"],
    ["営業時間 月〜金 10:00〜18:00", "ゲツ キン"],
    ["月-金 9時", "ゲツ キン"],
    ["月・水・金", "ゲツ スイ キン"],
    ["毎週火、木", "カ モク"],
    ["土・日・祝", "ド ニチ シュク"],
    ["1月12日(月・祝)", "ゲツ シュク"],
  ])("%s", (text, reading) => {
    expect(days(text)).toBe(reading);
  });

  test.each([
    ["月がきれい", "ツキ"],
    ["水・お湯", "ミズ"],
    ["いす(木)", "キ"],
    ["木と水", "キ ミズ"],
    ["お金と金", "カネ"],
  ])("is not made out of %s", (text, reading) => {
    expect(days(text)).toBe(reading);
  });
});
