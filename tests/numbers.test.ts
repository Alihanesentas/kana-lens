import { describe, expect, test } from "vitest";
import { numbersIn, readNumber } from "../src/numbers";

const readings = (text: string) => numbersIn(text).map((n) => `${n.text} ${n.reading}`);
const meanings = (text: string) => numbersIn(text).map((n) => n.meaning);

describe("reading a number", () => {
  test("counts in tens, hundreds, thousands and ten thousands", () => {
    expect(readNumber(0)).toBe("ゼロ");
    expect(readNumber(7)).toBe("なな");
    expect(readNumber(10)).toBe("じゅう");
    expect(readNumber(42)).toBe("よんじゅうに");
    expect(readNumber(1200)).toBe("せんにひゃく");
    expect(readNumber(10000)).toBe("いちまん");
    expect(readNumber(25800)).toBe("にまんごせんはっぴゃく");
    expect(readNumber(100000000)).toBe("いちおく");
  });

  test("changes the sound of some hundreds and thousands", () => {
    expect(readNumber(300)).toBe("さんびゃく");
    expect(readNumber(600)).toBe("ろっぴゃく");
    expect(readNumber(800)).toBe("はっぴゃく");
    expect(readNumber(3000)).toBe("さんぜん");
    expect(readNumber(8000)).toBe("はっせん");
    expect(readNumber(10000000)).toBe("いっせんまん");
  });
});

describe("prices", () => {
  test("are read with yen, however the number is written", () => {
    expect(readings("1,200円です")).toEqual(["1,200円 せんにひゃくえん"]);
    expect(readings("１２００円")).toEqual(["１２００円 せんにひゃくえん"]);
    expect(readings("三百円")).toEqual(["三百円 さんびゃくえん"]);
    expect(readings("1万5千円")).toEqual(["1万5千円 いちまんごせんえん"]);
    expect(readings("¥980")).toEqual(["¥980 きゅうひゃくはちじゅうえん"]);
    expect(readings("4円")).toEqual(["4円 よえん"]);
    expect(meanings("1万5千円")).toEqual(["15,000 yen"]);
  });
});

describe("dates and times", () => {
  test("have their own readings for the days of the month", () => {
    expect(readings("3月10日")).toEqual(["3月10日 さんがつとおか"]);
    expect(readings("4月1日")).toEqual(["4月1日 しがつついたち"]);
    expect(readings("9月20日")).toEqual(["9月20日 くがつはつか"]);
    expect(readings("7月24日")).toEqual(["7月24日 しちがつにじゅうよっか"]);
    expect(readings("5月19日")).toEqual(["5月19日 ごがつじゅうくにち"]);
    expect(meanings("3月10日")).toEqual(["March 10"]);
  });

  test("are read whole with the year", () => {
    expect(readings("2026年12月23日")).toEqual(["2026年12月23日 にせんにじゅうろくねんじゅうにがつにじゅうさんにち"]);
    expect(meanings("2026年12月23日")).toEqual(["December 23, 2026"]);
    expect(meanings("2024年4月")).toEqual(["April 2024"]);
  });

  test("turn a year of an era into the year it is", () => {
    expect(readings("令和6年")).toEqual(["令和6年 れいわろくねん"]);
    expect(meanings("令和6年")).toEqual(["2024"]);
    expect(meanings("昭和六十四年")).toEqual(["1989"]);
    expect(readings("平成元年")).toEqual(["平成元年 へいせいがんねん"]);
    expect(meanings("平成元年")).toEqual(["1989"]);
    expect(meanings("令和6年4月1日")).toEqual(["April 1, 2024"]);
  });

  test("tell the time, also written with a colon", () => {
    expect(readings("午後3時15分")).toEqual(["午後3時15分 ごごさんじじゅうごふん"]);
    expect(meanings("午後3時15分")).toEqual(["3:15 pm"]);
    expect(readings("4時30分")).toEqual(["4時30分 よじさんじゅっぷん"]);
    expect(readings("9時半")).toEqual(["9時半 くじはん"]);
    expect(meanings("9時半")).toEqual(["9:30"]);
    expect(readings("7:05から")).toEqual(["7:05 しちじごふん"]);
    expect(readings("10:00〜18:30")).toEqual(["10:00 じゅうじ", "18:30 じゅうはちじさんじゅっぷん"]);
    expect(meanings("0時")).toEqual(["0:00"]);
  });

  test("are read when only signs stand between their numbers, as on labels and posters", () => {
    expect(readings("賞味期限 2026.12.31")).toEqual(["2026.12.31 にせんにじゅうろくねんじゅうにがつさんじゅういちにち"]);
    expect(meanings("2026/1/4 2026-01-20")).toEqual(["January 4, 2026", "January 20, 2026"]);
    expect(readings("12/24(木)開催")).toEqual(["12/24 じゅうにがつにじゅうよっか"]);
    expect(meanings("１／５（祝）まで")).toEqual(["January 5"]);
    // Half, a version, a phone number or no such day.
    for (const text of ["1/2", "2026.13.01", "2026/2/30", "2026.1.4.5", "0120-12-31", "1/2(半分)"]) expect(numbersIn(text)).toEqual([]);
  });

  test("are left alone when there is no such day or time", () => {
    expect(meanings("2月31日")).not.toContain("February 31");
    expect(readings("3:75")).toEqual([]);
    expect(readings("13月")).toEqual([]);
  });
});

describe("counted things", () => {
  test("change the sound of the number and the counter", () => {
    expect(readings("1本 2本 3本 6本 8本 10本")).toEqual([
      "1本 いっぽん", "2本 にほん", "3本 さんぼん", "6本 ろっぽん", "8本 はっぽん", "10本 じゅっぽん",
    ]);
    expect(readings("3階 6階 8階")).toEqual(["3階 さんがい", "6階 ろっかい", "8階 はっかい"]);
    expect(readings("1回 3回")).toEqual(["1回 いっかい", "3回 さんかい"]);
    expect(readings("1個 11個")).toEqual(["1個 いっこ", "11個 じゅういっこ"]);
    expect(readings("1冊 8歳 10週間")).toEqual(["1冊 いっさつ", "8歳 はっさい", "10週間 じゅっしゅうかん"]);
    expect(readings("1匹 3匹 4匹")).toEqual(["1匹 いっぴき", "3匹 さんびき", "4匹 よんひき"]);
    expect(readings("3分 4分 10分間")).toEqual(["3分 さんぷん", "4分 よんぷん", "10分間 じゅっぷんかん"]);
    expect(readings("100本")).toEqual(["100本 ひゃっぽん"]);
    expect(readings("2枚 3台")).toEqual(["2枚 にまい", "3台 さんだい"]);
  });

  test("have readings of their own for people, ages and small numbers", () => {
    expect(readings("1人 2人 3人 4人 7人")).toEqual(["1人 ひとり", "2人 ふたり", "3人 さんにん", "4人 よにん", "7人 ななにん"]);
    expect(readings("20歳")).toEqual(["20歳 はたち"]);
    expect(readings("1つ 八つ")).toEqual(["1つ ひとつ", "八つ やっつ"]);
    expect(readings("3日間")).toEqual(["3日間 みっかかん"]);
    expect(readings("2人前")).toEqual(["2人前 ににんまえ"]);
  });

  test("say what the counter is for", () => {
    expect(meanings("3本")).toEqual(["3 long, thin things"]);
    expect(meanings("1枚")).toEqual(["1 flat thing"]);
    expect(meanings("2人")).toEqual(["2 people"]);
    expect(meanings("1人")).toEqual(["1 person"]);
    expect(meanings("5階")).toEqual(["5th floor"]);
    expect(meanings("20歳")).toEqual(["20 years old"]);
    expect(meanings("50%")).toEqual(["50 percent"]);
  });

  test("with 第 before them say which one", () => {
    expect(readings("第3回")).toEqual(["第3回 だいさんかい"]);
    expect(meanings("第3回")).toEqual(["3rd time"]);
  });
});

describe("sizes and lengths", () => {
  test("are read with their unit, also with a point", () => {
    expect(readings("500ml")).toEqual(["500ml ごひゃくミリリットル"]);
    expect(readings("2.5kg")).toEqual(["2.5kg にてんごキログラム"]);
    expect(readings("0.5L")).toEqual(["0.5L れいてんごリットル"]);
    expect(readings("10％")).toEqual(["10％ じゅっパーセント"]);
    expect(meanings("2.5kg 1km")).toEqual(["2.5 kilograms", "1 kilometre"]);
  });

  test("tell a half, a floor below ground and the one before 目", () => {
    expect(readings("2時間半")).toEqual(["2時間半 にじかんはん"]);
    expect(meanings("2時間半")).toEqual(["2 and a half hours"]);
    expect(meanings("地下1階")).toEqual(["basement floor 1"]);
    expect(readings("3人目")).toEqual(["3人目 さんにんめ"]);
    expect(meanings("2回目 3つ目 1番目")).toEqual(["2nd time", "3rd one", "1st"]);
    expect(meanings("3番線")).toEqual(["platform 3"]);
  });
});

describe("numbers in a text", () => {
  test("written with kanji are read when nothing else can be meant", () => {
    expect(readings("駅から十五分かかる")).toEqual(["十五分 じゅうごふん"]);
    expect(readings("三十分以内")).toEqual(["三十分 さんじゅっぷん"]);
    expect(readings("二十歳未満")).toEqual(["二十歳 はたち"]);
    expect(readings("十分間待つ")).toEqual(["十分間 じゅっぷんかん"]);
    expect(readings("三日間有効")).toEqual(["三日間 みっかかん"]);
    // 十分 alone is most often "enough", and 五分五分 is fifty-fifty.
    expect(readings("十分です")).toEqual([]);
    // A count right after another: once a day is told by both.
    expect(readings("一日三回、食後に")).toEqual(["一日 いちにち", "三回 さんかい"]);
    expect(readings("約三十分")).toEqual(["三十分 さんじゅっぷん"]);
    expect(readings("毎日十時間寝る")).toEqual(["十時間 じゅうじかん"]);
    // Two or three, not twenty-three.
    for (const text of ["二三日", "四五人", "二、三人"]) expect(readings(text)).not.toContainEqual(expect.stringContaining("じゅう"));
  });

  test("come in the order they stand", () => {
    expect(readings("令和6年4月1日、ビール2本で1,200円")).toEqual([
      "令和6年4月1日 れいわろくねんしがつついたち",
      "2本 にほん",
      "1,200円 せんにひゃくえん",
    ]);
  });

  test("leave out phone numbers, codes and plain words with a number in them", () => {
    expect(readings("03-1234-5678")).toEqual([]);
    expect(readings("〒100-0001")).toEqual([]);
    expect(readings("一般の人は一番二人三脚")).toEqual([]);
    expect(readings("日本人と三日月")).toEqual([]);
    expect(readings("猫です")).toEqual([]);
  });

  test("are looked for quickly in a long run of digits", () => {
    const start = performance.now();
    expect(numbersIn("1".repeat(5000) + "x")).toEqual([]);
    expect(numbersIn("一".repeat(5000))).toEqual([]);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  test("are looked for quickly in a long run of counts", () => {
    expect(numbersIn("一日".repeat(20000))).toHaveLength(20000);
  });

  test("leave out a decade and 一時 in a longer word, and take a full year as a year", () => {
    expect(readings("昭和40年代 1990年代")).toEqual([]);
    expect(readings("一時停止")).toEqual([]);
    expect(readings("一時です")).toEqual(["一時 いちじ"]);
    expect(meanings("二千二十六年")).toEqual(["2026"]);
  });

  test("have romaji", () => {
    expect(numbersIn("3本")[0]!.romaji).toBe("sanbon");
  });
});
