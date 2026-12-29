// Prices, dates, times and counted things: how the number and its counter are said together, which
// the word splitter cannot tell (3本 is さんぼん and 令和6年 is 2024).
import { toRomaji } from "./romaji";

export type NumberNote = { text: string; reading: string; romaji: string; meaning: string };

const DIGITS = ["", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"];
const HUNDREDS: Record<number, string> = { 1: "ひゃく", 3: "さんびゃく", 6: "ろっぴゃく", 8: "はっぴゃく" };
const THOUSANDS: Record<number, string> = { 1: "せん", 3: "さんぜん", 8: "はっせん" };

function underTenThousand(n: number): string {
  const [thousands, hundreds, tens] = [1000, 100, 10].map((unit) => Math.floor(n / unit) % 10) as [number, number, number];
  return (
    (thousands ? (THOUSANDS[thousands] ?? DIGITS[thousands] + "せん") : "") +
    (hundreds ? (HUNDREDS[hundreds] ?? DIGITS[hundreds] + "ひゃく") : "") +
    (tens ? (tens === 1 ? "" : DIGITS[tens]) + "じゅう" : "") +
    DIGITS[n % 10]
  );
}

export function readNumber(n: number): string {
  if (n === 0) return "ゼロ";
  const [oku, man, rest] = [Math.floor(n / 1e8), Math.floor(n / 1e4) % 1e4, n % 1e4];
  // 1000万 is いっせんまん, though 1000 alone is せん.
  const large = (part: number, unit: string) => (part ? (part === 1000 ? "いっせん" : underTenThousand(part)) + unit : "");
  return large(oku, "おく") + large(man, "まん") + underTenThousand(rest);
}

// How a counter meets the number before it. "h" counters turn into p or b (いっぽん, さんぼん), the
// others only shorten the number (いっかい, いっさい).
type Sound = "h" | "k" | "s" | "plain";
type Counter = {
  reading: string;
  sound?: Sound;
  // Readings that follow no rule, for a number on its own.
  whole?: Record<number, string>;
  // Numbers whose last digit is said another way: 4時 is よじ.
  last?: Record<number, string>;
  // The start of the counter after 3 when it changes: さんがい.
  three?: string;
  // What is counted: one, several, and what the 3rd is called when it is not the same word.
  one: string;
  many?: string;
  order?: string;
  // Not a count but the name of one: 5階 is the 5th floor and 3番線 platform 3.
  ordinal?: boolean;
  named?: boolean;
  // Written with kanji these mean something else: 一番 (most), 十分 (enough).
  digitsOnly?: boolean;
};

const CLOCK = { 4: "よ", 7: "しち", 9: "く" };
const DAYS = [
  "", "ついたち", "ふつか", "みっか", "よっか", "いつか", "むいか", "なのか", "ようか", "ここのか", "とおか",
];
const dayOfMonth = (day: number) => {
  if (day <= 10) return DAYS[day]!;
  if (day === 20) return "はつか";
  if (day % 10 === 4) return readNumber(day - 4) + "よっか";
  return sayBefore(day, { 7: "しち", 9: "く" }) + "にち";
};
const daysCounted: Record<number, string> = Object.fromEntries(
  Array.from({ length: 31 }, (_, i) => i + 1).map((day) => [day, day === 1 ? "いちにち" : dayOfMonth(day)]),
);

const COUNTERS: Record<string, Counter> = {
  円: { reading: "えん", last: { 4: "よ" }, one: "yen", many: "yen" },
  人: { reading: "にん", whole: { 1: "ひとり", 2: "ふたり" }, last: { 4: "よ" }, one: "person", many: "people" },
  人前: { reading: "にんまえ", last: { 4: "よ" }, one: "serving" },
  名: { reading: "めい", one: "person", many: "people" },
  つ: {
    reading: "つ",
    whole: { 1: "ひとつ", 2: "ふたつ", 3: "みっつ", 4: "よっつ", 5: "いつつ", 6: "むっつ", 7: "ななつ", 8: "やっつ", 9: "ここのつ" },
    one: "thing",
  },
  個: { reading: "こ", sound: "k", one: "piece" },
  本: { reading: "ほん", sound: "h", one: "long, thin thing" },
  杯: { reading: "はい", sound: "h", one: "cup or bowl", many: "cups or bowls" },
  匹: { reading: "ひき", sound: "h", one: "small animal" },
  枚: { reading: "まい", one: "flat thing" },
  冊: { reading: "さつ", sound: "s", one: "book" },
  台: { reading: "だい", one: "machine or vehicle", many: "machines or vehicles" },
  頭: { reading: "とう", sound: "s", one: "large animal" },
  点: { reading: "てん", sound: "s", one: "point or item", many: "points or items" },
  足: { reading: "そく", sound: "s", three: "ぞ", one: "pair of footwear", many: "pairs of footwear" },
  回: { reading: "かい", sound: "k", one: "time" },
  度: { reading: "ど", one: "degree or time", many: "degrees or times", order: "time" },
  倍: { reading: "ばい", one: "time as much", many: "times as much" },
  階: { reading: "かい", sound: "k", three: "が", one: "floor", ordinal: true },
  歳: { reading: "さい", sound: "s", whole: { 20: "はたち" }, one: "year old", many: "years old" },
  才: { reading: "さい", sound: "s", whole: { 20: "はたち" }, one: "year old", many: "years old" },
  泊: { reading: "はく", sound: "h", three: "ぱ", one: "night’s stay", many: "nights’ stay" },
  番: { reading: "ばん", one: "number", named: true, order: "", digitsOnly: true },
  番線: { reading: "ばんせん", one: "platform", named: true },
  号車: { reading: "ごうしゃ", one: "train car", named: true },
  号室: { reading: "ごうしつ", one: "room", named: true },
  丁目: { reading: "ちょうめ", sound: "s", one: "block", named: true },
  秒: { reading: "びょう", one: "second" },
  分: { reading: "ふん", sound: "h", one: "minute", digitsOnly: true },
  分間: { reading: "ふんかん", sound: "h", one: "minute" },
  時間: { reading: "じかん", last: CLOCK, one: "hour" },
  日: { reading: "にち", whole: daysCounted, one: "day" },
  日間: { reading: "にちかん", whole: Object.fromEntries(Object.entries(daysCounted).map(([n, said]) => [n, said + "かん"])), one: "day" },
  週: { reading: "しゅう", sound: "s", one: "week" },
  軒: { reading: "けん", sound: "k", three: "げ", one: "house or shop", many: "houses or shops" },
  件: { reading: "けん", sound: "k", one: "case or item", many: "cases or items" },
  着: { reading: "ちゃく", sound: "s", one: "piece of clothing, or place in a race", many: "pieces of clothing, or places in a race" },
  曲: { reading: "きょく", sound: "k", one: "piece of music", many: "pieces of music" },
  種類: { reading: "しゅるい", sound: "s", one: "kind" },
  章: { reading: "しょう", sound: "s", one: "chapter" },
  課: { reading: "か", sound: "k", one: "lesson" },
  か所: { reading: "かしょ", sound: "k", one: "place" },
  か国: { reading: "かこく", sound: "k", one: "country", many: "countries" },
  週間: { reading: "しゅうかん", sound: "s", one: "week" },
  か月: { reading: "かげつ", sound: "k", one: "month" },
  か月間: { reading: "かげつかん", sound: "k", one: "month" },
  年: { reading: "ねん", last: { 4: "よ" }, one: "year" },
  年間: { reading: "ねんかん", last: { 4: "よ" }, one: "year" },
};
// Units come after a number as they are, also after one with a point.
const UNITS: Record<string, [string, string]> = {
  "%": ["パーセント", "percent"],
  km: ["キロメートル", "kilometre"],
  cm: ["センチメートル", "centimetre"],
  mm: ["ミリメートル", "millimetre"],
  m: ["メートル", "metre"],
  kg: ["キログラム", "kilogram"],
  g: ["グラム", "gram"],
  ml: ["ミリリットル", "millilitre"],
  l: ["リットル", "litre"],
};
// The first year of each era and, once it was over, its last.
const ERAS: Record<string, { reading: string; first: number; last?: number }> = {
  明治: { reading: "めいじ", first: 1868, last: 1912 },
  大正: { reading: "たいしょう", first: 1912, last: 1926 },
  昭和: { reading: "しょうわ", first: 1926, last: 1989 },
  平成: { reading: "へいせい", first: 1989, last: 2019 },
  令和: { reading: "れいわ", first: 2019 },
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LONGEST_DAY = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// The number with its last digit said the way the counter asks for.
function sayBefore(n: number, last: Record<number, string> = {}): string {
  const digit = n % 10;
  return last[digit] ? (n > digit ? readNumber(n - digit) : "") + last[digit] : readNumber(n);
}

const P: Record<string, string> = { ほ: "ぽ", は: "ぱ", ひ: "ぴ", ふ: "ぷ" };
const B: Record<string, string> = { ほ: "ぼ", は: "ば", ひ: "び", ふ: "ぷ" };

function count(n: number, counter: Counter): string {
  const { reading, sound = "plain", whole, last, three } = counter;
  if (whole?.[n]) return whole[n];
  const said = sayBefore(n, last);
  const first = reading[0]!;
  const rest = reading.slice(1);
  if (sound === "plain") return said + reading;
  const digit = n % 10;
  if (digit === 3) return said + (three ?? (sound === "h" ? B[first]! : first)) + rest;
  // 4分 is よんぷん, though 4本 is よんほん.
  if (digit === 4 && first === "ふ") return said + P[first] + rest;
  const short = said
    .replace(/いち$/, "いっ")
    .replace(/はち$/, "はっ")
    .replace(/じゅう$/, "じゅっ")
    .replace(/ろく$/, sound === "s" ? "ろく" : "ろっ")
    .replace(/([ひびぴ]ゃ)く$/, sound === "s" ? "$1く" : "$1っ");
  if (short !== said) return short + (sound === "h" ? P[first] : first) + rest;
  // After せん and まん: せんぼん.
  if (sound === "h" && /[せぜま]ん$/.test(said)) return said + B[first] + rest;
  return said + reading;
}

const KANJI_DIGITS = "〇一二三四五六七八九";
const SMALL: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
const LARGE: Record<string, number> = { 万: 1e4, 億: 1e8 };

// 1,200, 三百, 1万5千 and 二〇二六.
function valueOf(written: string): number | undefined {
  const text = written.replace(/,/g, "").replace(/[〇一二三四五六七八九]/g, (c) => String(KANJI_DIGITS.indexOf(c)));
  if (/^\d+$/.test(text)) return text.length <= 12 ? Number(text) : undefined;
  let [total, part, digits] = [0, 0, ""];
  for (const char of text) {
    if (SMALL[char]) {
      part += Number(digits || 1) * SMALL[char];
      digits = "";
    } else if (LARGE[char]) {
      // 万 needs a number before it: 1万.
      if (!digits && !part) return undefined;
      total += (part + Number(digits || 0)) * LARGE[char];
      [part, digits] = [0, ""];
    } else digits += char;
  }
  return total + part + Number(digits || 0);
}

const plural = (n: number, { one, many }: Pick<Counter, "one" | "many">) => (n === 1 ? one : (many ?? one + "s"));
const grouped = (n: number) => n.toLocaleString("en-US");
function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${grouped(n)}${(teen ? undefined : { 1: "st", 2: "nd", 3: "rd" }[n % 10]) ?? "th"}`;
}

type Match = { length: number; reading: string; meaning: string };
// `cut` tells whether a word ends so far into the text, when the text was split into words.
type Cut = (length: number) => boolean;
type Find = (text: string, cut?: Cut) => Match | undefined;

// A run of digits is taken whole or not at all, so a long one does not send the search back and forth.
const ARABIC = "\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+(?!\\d)";
const NUMBER = `(?:(?:${ARABIC}|[〇一二三四五六七八九])?[十百千万億]|${ARABIC}|[〇一二三四五六七八九])+`;
const hasKanji = (written: string) => /[〇一二三四五六七八九十百]/.test(written);

const MONTH_DIGITS = { 4: "し", 7: "しち", 9: "く" };
const startsWithKanji = (text: string) => /^\p{Script=Han}/u.test(text);

const DATE = new RegExp(`^(?:(?:(${Object.keys(ERAS).join("|")})(元|${NUMBER})|(\\d{4}|[〇一二三四五六七八九]{4}))年(?!代))?(?:(${NUMBER})月(?:(${NUMBER})日(?!間|目))?)?`);

const date: Find = (text) => {
  const [whole, era, eraYear, plainYear, monthText, dayText] = DATE.exec(text)!;
  if (!whole) return undefined;
  let reading = "";
  let year: number | undefined;
  if (era) {
    const { reading: name, first, last } = ERAS[era]!;
    const nth = eraYear === "元" ? 1 : valueOf(eraYear!);
    if (!nth || nth > 150 || (last && first + nth - 1 > last)) return undefined;
    year = first + nth - 1;
    reading = name + (eraYear === "元" ? "がんねん" : count(nth, COUNTERS["年"]!));
  } else if (plainYear) {
    year = valueOf(plainYear)!;
    if (year === 0) return undefined;
    reading = count(year, COUNTERS["年"]!);
  }
  const month = monthText ? valueOf(monthText)! : undefined;
  const day = dayText ? valueOf(dayText)! : undefined;
  if (month === undefined) return { length: whole.length, reading, meaning: String(year) };
  // No such month or day: only what comes before it is read.
  const until = (mark: string) => whole.lastIndexOf(mark) + 1;
  if (month < 1 || month > 12) return year ? { length: until("年"), reading, meaning: String(year) } : undefined;
  reading += sayBefore(month, MONTH_DIGITS) + "がつ";
  const name = MONTHS[month - 1]!;
  if (day === undefined || day < 1 || day > LONGEST_DAY[month - 1]!) {
    return { length: until("月"), reading, meaning: year ? `${name} ${year}` : name };
  }
  return { length: whole.length, reading: reading + dayOfMonth(day), meaning: `${name} ${day}${year ? `, ${year}` : ""}` };
};

const SLASHED = /^([12]\d{3})([./-])(\d{1,2})\2(\d{1,2})(?![\d./-]*\d)/;
// Without a year only a day of the week tells it from a half or a score: 12/24(木).
const WITH_WEEKDAY = /^(\d{1,2})\/(\d{1,2})(?=\s?\([月火水木金土日祝](?:[・祝]|\)))/;

const dateInSigns: Find = (text) => {
  const full = SLASHED.exec(text);
  const short = full ? null : WITH_WEEKDAY.exec(text);
  const found = full ?? short;
  if (!found) return undefined;
  const year = full ? `${full[1]}年` : "";
  const [month, day] = found.slice(-2).map(Number) as [number, number];
  if (day < 1 || day > (LONGEST_DAY[month - 1] ?? 0)) return undefined;
  const read = date(`${year}${month}月${day}日`);
  return read && { ...read, length: found[0].length };
};

const TIME = new RegExp(`^(午前|午後)?(?:(\\d{1,2}):(\\d{2})(?![\\d:])|(${NUMBER})時(?!間)(?:(半)|(${NUMBER})分(?!間))?)`);

const time: Find = (text, cut) => {
  const found = TIME.exec(text);
  if (!found) return undefined;
  const [whole, half, colonHour, colonMinute, hourText, thirty, minuteText] = found;
  const hour = colonHour ? Number(colonHour) : valueOf(hourText!)!;
  const minute = colonMinute ? Number(colonMinute) : thirty ? 30 : minuteText ? valueOf(minuteText)! : 0;
  // Shops open past midnight write 25時.
  if (hour > 29 || minute > 59) return undefined;
  // 一時停止 is a short stop, not one o'clock.
  const apart = cut?.((half ?? "").length + (hourText ?? "").length) && cut(whole.length);
  if (hourText && hasKanji(hourText) && !apart && startsWithKanji(text.slice(whole.length))) return undefined;
  const reading =
    ({ 午前: "ごぜん", 午後: "ごご" }[half ?? ""] ?? "") +
    (hour === 0 ? "れい" : sayBefore(hour, CLOCK)) +
    "じ" +
    (thirty ? "はん" : minute ? count(minute, COUNTERS["分"]!) : "");
  const suffix = half && hour <= 12 ? (half === "午前" ? " am" : " pm") : "";
  return { length: whole.length, reading, meaning: `${hour}:${String(minute).padStart(2, "0")}${suffix}` };
};

const YEN = new RegExp(`^¥\\s?(${ARABIC})(?!\\.?\\d)`);

const yen: Find = (text) => {
  const found = YEN.exec(text);
  const n = found && valueOf(found[1]!);
  if (!found || n == null) return undefined;
  return { length: found[0].length, reading: count(n, COUNTERS["円"]!), meaning: `${grouped(n)} yen` };
};

const MEASURE = new RegExp(`^(\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.(\\d+))?\\s?(%|(?:km|cm|mm|m|kg|g|ml|l)(?![a-z]))`, "i");

const measure: Find = (text) => {
  const found = MEASURE.exec(text);
  if (!found) return undefined;
  const [whole, integer, decimals, unit] = found;
  const [reading, name] = UNITS[unit!.toLowerCase()]!;
  const n = valueOf(integer!);
  if (n === undefined) return undefined;
  const point = decimals ? "てん" + [...decimals].map((d) => DIGITS[Number(d)] || "ゼロ").join("") : "";
  const said = (point && n === 0 ? "れい" : readNumber(n)) + point;
  // 10% and 10km shorten the ten, as counters do.
  const short = /^[パキセ]/.test(reading) ? said.replace(/じゅう$/, "じゅっ") : said;
  const shown = grouped(n) + (decimals ? `.${decimals}` : "");
  const ending = name === "percent" || shown === "1" ? "" : "s";
  return { length: whole.length, reading: short + reading, meaning: `${shown} ${name}${ending}` };
};

// か月, か所 and か国 are written with any of these.
const KA = "[かカヵケヶ]";
const names = Object.keys(COUNTERS).sort((a, b) => b.length - a.length);
const COUNTED = new RegExp(`^(第|地下)?(${NUMBER})\\s?(${names.map((n) => n.replace(/^か/, KA)).join("|")})(半)?(目)?`);

const counted: Find = (text, cut) => {
  const found = COUNTED.exec(text);
  if (!found) return undefined;
  const [, before, written, name] = found;
  let whole = found[0];
  let half: string | undefined = found[4];
  let nth: string | undefined = found[5];
  const n = valueOf(written!);
  if (n === undefined) return undefined;
  const counter = COUNTERS[name!.replace(new RegExp(`^${KA}`), "か")]!;
  if (hasKanji(written!)) {
    // 二三日 is two or three days, not 23.
    if (written!.length === 2 && KANJI_DIGITS.indexOf(written![1]!) === KANJI_DIGITS.indexOf(written![0]!) + 1) return undefined;
    // Written with a single kanji it is often part of a longer word: 二人三脚, 三日月. 三日間, 二十歳
    // and 一日 with another count after it (一日三回) are not.
    const rest = text.slice(whole.length);
    const apart = cut?.((before ?? "").length + written!.length) && cut(whole.length);
    const alone = written!.length > 1 || name!.endsWith("間") || apart;
    if (!alone && (counter.digitsOnly || (startsWithKanji(rest) && !COUNTED.test(rest)))) return undefined;
  }
  if (name === "つ" && (n < 1 || n > 9)) return undefined;
  if (name === "年" && text[whole.length] === "代") return undefined;
  if (before === "地下" && name !== "階") return undefined;
  if (half && !name!.endsWith("間") && name !== "年") {
    // 3本半 is not said often enough to be sure of; only the count is read.
    whole = whole.slice(0, whole.indexOf("半"));
    half = nth = undefined;
  }
  const reading =
    ({ 第: "だい", 地下: "ちか" }[before ?? ""] ?? "") + count(n, counter) + (half ? "はん" : "") + (nth ? "め" : "");
  return { length: whole.length, reading, meaning: meaningOf(n, name!, counter, { before, half, nth }) };
};

function meaningOf(n: number, name: string, counter: Counter, { before, half, nth }: { before?: string; half?: string; nth?: string }): string {
  if (before === "地下") return `basement floor ${n}`;
  if (counter.ordinal || nth || before === "第") {
    const what = counter.order ?? (name === "つ" ? "one" : counter.one);
    return `${ordinal(n)} ${what}`.trim();
  }
  if (counter.named) return `${counter.one} ${n}`;
  if (half) return `${grouped(n)} and a half ${counter.many ?? counter.one + "s"}`;
  if (name === "年" && n >= 1000 && n < 3000) return String(n);
  if (name === "日" && n === 1) return "1 day; as a date it is ついたち, the 1st";
  if (name === "日" && n <= 31) return `${n} days, or the ${ordinal(n)}`;
  return `${grouped(n)} ${plural(n, counter)}`;
}

// Words written with kanji that a number may follow.
const LEADS_IN = /(約|毎日|徒歩|最大|最低|合計)$/;
const PRICE = new RegExp(`^${NUMBER}円`);
const FINDERS: Find[] = [dateInSigns, date, time, yen, measure, counted];

// Full-width digits and signs as plain ones. Each stays one character, so places in the text hold.
const plain = (text: string) =>
  text.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/￥/g, "¥");

// `cut` tells whether a word starts or ends at a place in the text, when it was split into words: then
// 三本 in 三本飲む is known to be no part of a longer word.
export function numbersIn(original: string, cut?: Cut): NumberNote[] {
  const text = plain(original);
  const notes: NumberNote[] = [];
  let at = 0;
  while (at < text.length) {
    const rest = text.slice(at);
    const before = text[at - 1] ?? "";
    // 数百円 is some hundreds, and 十 in 赤十字 counts nothing. A price may follow any other word.
    const inside = /^[〇一二三四五六七八九十百千万億]/.test(rest) && /\p{Script=Han}/u.test(before) && notes.at(-1)?.text.at(-1) !== before;
    const price = PRICE.test(rest) && !/[数何幾]/.test(before);
    const led = inside && LEADS_IN.test(text.slice(Math.max(0, at - 2), at));
    const apart = cut?.(at) && !/[数何幾第]/.test(before);
    const from = at;
    const match =
      inside && !price && !led && !apart ? undefined : FINDERS.map((find) => find(rest, cut && ((length) => cut(from + length)))).find(Boolean);
    if (match) {
      notes.push({
        text: original.slice(at, at + match.length),
        reading: match.reading,
        romaji: toRomaji(match.reading),
        meaning: match.meaning,
      });
      at += match.length;
      continue;
    }
    // A phone number, a code or a plain number is passed whole, so its end is not read as something else.
    at += /^(?:[a-z\d][\d,.:/-]*\d|[\d〇一二三四五六七八九十百千万億]+)/i.exec(rest)?.[0].length ?? 1;
  }
  return notes;
}
