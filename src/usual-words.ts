// The splitter and the dictionary know every rare word, and so now and then take a very common one for
// a rare one: いい for 言い, さん for "three", なん for "difficulty". Here such words, few and in nearly
// every sentence, get what they are mostly meant to be.
import type { Entry } from "./dictionary";

type Token = {
  surface_form: string;
  basic_form: string;
  pos: string;
  pos_detail_1: string;
  conjugated_type: string;
  conjugated_form: string;
  reading?: string;
  pronunciation?: string;
};

// What follows 言い, as in 言います, 言いたい and 言いながら.
const AFTER_STEM = new Set(["ます", "たい", "ながら", "なさる", "そう", "たがる", "すぎる", "つつ", "やすい", "にくい", "に", "はじめる", "出す", "続ける", "かける", "きる"]);

// What one needs (お金がいる) rather than who is there (子供がいる).
const NEEDED = /^(お?金|おかね|時間|じかん|ビザ|パスポート|許可|予約|勇気|助け|切符|鍵|傘|手間|説明|必要)$/;

const SHUTS = /^(みせ|おみせ|店|お店|ドア|まど|窓|もん|門|とびら|ゆうびんきょく|郵便局|ぎんこう|銀行)$/;
const CRIES = /^(こども|子ども|あかちゃん|赤ちゃん|ねこ|いぬ|とり|ことり|むし|おとうと|いもうと|ひと)$/;

const one = <T extends Token>(token: T, over: Partial<Token>): T => ({ ...token, ...over });

function joined<T extends Token>(a: T, b: T, over: Partial<Token>): T {
  const said = (t: T) => t.reading ?? t.surface_form;
  return one(a, {
    surface_form: a.surface_form + b.surface_form,
    basic_form: a.surface_form + b.surface_form,
    conjugated_type: "*",
    conjugated_form: "*",
    reading: said(a) + said(b),
    pronunciation: (a.pronunciation ?? said(a)) + (b.pronunciation ?? said(b)),
    ...over,
  });
}

// Goes through the words of a sentence and puts right the common ones the splitter gets wrong.
export function asUsual<T extends Token>(tokens: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const { surface_form: text, basic_form: base, pos } = token;
    const before = out.at(-1);
    const next = tokens[i + 1];
    const verb = pos === "動詞";
    if (verb && text === "いい" && !(next && AFTER_STEM.has(next.basic_form))) {
      out.push(one(token, { basic_form: "いい", pos: "形容詞", pos_detail_1: "自立", conjugated_type: "形容詞・イイ", conjugated_form: "基本形" }));
    } else if (pos === "形容詞" && text === "よく" && base === "よく") {
      out.push(one(token, { basic_form: "よい" }));
    } else if (verb && text === "する" && token.conjugated_type.startsWith("五段")) {
      out.push(one(token, { conjugated_type: "サ変・スル" }));
    } else if (verb && text === "いる" && token.pos_detail_1 === "自立") {
      const needed = before?.surface_form === "が" && NEEDED.test(out.at(-2)?.surface_form ?? "");
      out.push(one(token, { conjugated_type: needed ? "五段・ラ行" : "一段" }));
    } else if (verb && base === "降りる" && text === "降り" && /^[雨雪]$/.test(out.at(-2)?.surface_form ?? "") && before?.pos === "助詞") {
      out.push(one(token, { basic_form: "降る", conjugated_type: "五段・ラ行" }));
    } else if (verb && text === "いっ" && base === "いう" && next?.surface_form === "て" && /^(くる|来る|らっしゃる|いらっしゃる|まいる)$/.test(tokens[i + 2]?.basic_form ?? "")) {
      out.push(one(token, { basic_form: "いく", conjugated_type: "五段・カ行促音便" }));
    } else if (verb && text === "あさっ" && next?.surface_form === "て" && before?.surface_form !== "を") {
      out.push(joined(token, next, { pos: "名詞", pos_detail_1: "副詞可能" }));
      i++;
    } else if (verb && text === "おき" && base === "おく" && before?.surface_form === "に" && /(時|半|じ|はん|分|ふん|ぷん)$/.test(out.at(-2)?.surface_form ?? "")) {
      // At a time one gets up, しちじに起きる, and puts nothing.
      out.push(one(token, { basic_form: "おきる", conjugated_type: "一段" }));
    } else if (/^(いえ|かみ)$/.test(text) && pos !== "名詞" && next?.pos === "助詞" && /^[にへでがをのはも]$|^から$|^まで$/.test(next.surface_form)) {
      // いえに帰る is home and no "no", かみに書く on paper and no biting.
      out.push(one(token, { basic_form: text, pos: "名詞", pos_detail_1: "一般", conjugated_type: "*", conjugated_form: "*" }));
    } else if (text === "にく" && pos === "形容詞" && (!next || next.pos === "助詞" || next.basic_form === "です")) {
      // The end of 〜にくい takes no particle.
      const meat = one(token, { basic_form: "にく", pos: "名詞", pos_detail_1: "一般", conjugated_type: "*", conjugated_form: "*" });
      const from = before && /^(とり|ぶた|ぎゅう)$/.test(before.surface_form) ? out.pop() : undefined;
      out.push(from ? joined(from, meat, { pos: "名詞", pos_detail_1: "一般" }) : meat);
    } else if ((text === "え" && pos === "フィラー" && next?.pos === "助詞") || (text === "き" && pos === "助動詞" && before?.pos === "形容詞")) {
      out.push(one(token, { basic_form: text, pos: "名詞", pos_detail_1: "一般", conjugated_type: "*", conjugated_form: "*" }));
    } else if (text === "まつ" && pos === "名詞" && /^[でをに]$/.test(before?.surface_form ?? "") && next?.pos !== "助詞") {
      out.push(one(token, { pos: "動詞", pos_detail_1: "自立", conjugated_type: "五段・タ行", conjugated_form: "基本形" }));
    } else if (text === "しまっ" && base === "しまう" && /^[がはも]$/.test(before?.surface_form ?? "") && SHUTS.test(out.at(-2)?.surface_form ?? "")) {
      out.push(one(token, { basic_form: "しまる", conjugated_type: "五段・ラ行" }));
    } else if (text === "かく" && pos === "副詞" && before?.pos === "助詞" && next?.pos !== "名詞") {
      out.push(one(token, { pos: "動詞", pos_detail_1: "自立", conjugated_type: "五段・カ行イ音便", conjugated_form: "基本形" }));
    } else if (text === "なく" && pos === "形容詞" && before?.surface_form === "が" && CRIES.test(out.at(-2)?.surface_form ?? "") && next?.surface_form !== "て" && !next?.surface_form.startsWith("な")) {
      out.push(one(token, { basic_form: "なく", pos: "動詞", conjugated_type: "五段・カ行イ音便", conjugated_form: "基本形" }));
    } else if (text === "し" && base === "する" && next?.surface_form === "ぬ") {
      // With する it would be せぬ.
      out.push(joined(token, next, { pos: "動詞", pos_detail_1: "自立", conjugated_type: "五段・ナ行", conjugated_form: "基本形" }));
      i++;
    } else if (text === "なん" && next?.surface_form === "でも") {
      out.push(joined(token, next, { pos_detail_1: "一般" }));
      i++;
    } else if ((text === "じゃ" && next?.surface_form === "あ") || (text === "あの" && pos === "フィラー" && next?.surface_form === "う")) {
      out.push(joined(token, next, {}));
      i++;
    } else {
      out.push(token);
    }
  }
  return out;
}

type Asked = { surface: string; reading: string; base: string; pos: string; detail?: string; conjugation?: string; meaning?: string };

// For a word and what the splitter says of it: the meaning that is mostly meant, by how the dictionary
// puts it, and our own words where the dictionary does not have it.
const MEANT: Record<string, [when: RegExp, meaning: RegExp, own?: string][]> = {
  さん: [[/接尾/, /-san$/]],
  くん: [[/接尾/, /^Mr;/]],
  たち: [[/接尾/, /^pluralizing/]],
  さ: [[/接尾/, /^-ness/]],
  お: [[/^接頭詞/, /^honorific/]],
  中: [[/接尾/, /^during; while; in/]],
  なん: [[/名詞/, /^what$/]],
  の: [[/^名詞/, /^nominalizes/, "makes a noun of what comes before it (泳ぐの: swimming)"]],
  ん: [[/^名詞/, /^nominalizes/, "short for の, explains or stresses what is said (…んです)"]],
  どんどん: [[/^副詞/, /^rapidly/]],
  とおり: [[/非自立/, /^in accordance/, "the way that; just as (言うとおり: just as one says)"]],
  わけ: [[/^名詞/, /^reason; cause/]],
  いつか: [[/^名詞|^副詞/, /^some ?day/, "someday; sometime"]],
  あまり: [[/^副詞/, /^\(not\) very/]],
  ため: [[/^名詞/, /^sake; purpose/]],
  すごい: [[/^形容詞/, /^amazing/]],
  凄い: [[/^形容詞/, /^amazing/]],
  旨い: [[/^形容詞/, /^delicious/]],
  うまい: [[/^形容詞/, /^delicious/]],
  だれ: [[/./, /^who$/]],
  くる: [[/^動詞/, /^to come/]],
  かみ: [[/^名詞/, /^paper/]],
  いえ: [[/^名詞/, /^house/]],
  // Written in kana, as beginners' texts are, these are told apart by nothing else.
  あき: [[/^名詞/, /^autumn/]],
  うたう: [[/^動詞/, /^to sing/]],
  かいだん: [[/^名詞/, /^stairs/]],
  かさ: [[/^名詞/, /^umbrella/]],
  くも: [[/^名詞/, /^cloud/]],
  けいかん: [[/^名詞/, /^police/]],
  こうえん: [[/^名詞/, /^\(public\) park|^park/]],
  こおり: [[/^名詞/, /^ice/]],
  こんしゅう: [[/./, /^this week/]],
  さく: [[/^動詞/, /^to bloom/]],
  しめる: [[/^動詞/, /^to close/]],
  そうじ: [[/^名詞/, /^cleaning/]],
  ち: [[/^名詞/, /^blood/]],
  ちち: [[/^名詞/, /^father/]],
  つき: [[/^名詞(?!,接尾)/, /^moon/i]],
  とり: [[/^名詞/, /^bird/]],
  ならう: [[/^動詞/, /^to learn|^to take lessons/]],
  にく: [[/^名詞/, /^(flesh|meat)/]],
  ねる: [[/^動詞/, /^to sleep/]],
  はく: [[/^動詞/, /^to put on/]],
  はし: [[/^名詞/, /^chopsticks/]],
  はち: [[/^名詞/, /^eight/]],
  ふく: [[/^名詞/, /^clothes/], [/^動詞/, /^to blow/]],
  ふる: [[/^動詞/, /^to fall/]],
  まつ: [[/^動詞/, /^to wait/]],
  むら: [[/^名詞/, /^village/]],
  やすい: [[/自立/, /^cheap/]],
  ゆき: [[/^名詞/, /^snow/]],
  ろうか: [[/^名詞/, /^corridor/]],
  わたす: [[/^動詞/, /^to hand over/]],
  さげる: [[/^動詞/, /^to lower/]],
  き: [[/^名詞/, /^tree/]],
  ひ: [[/^名詞/, /^day/]],
  め: [[/^名詞(?!,接尾)/, /^eye/]],
  て: [[/^名詞/, /^hand/]],
  は: [[/^名詞/, /^tooth/]],
  せ: [[/^名詞/, /^height|^back/, "back; height"]],
  え: [[/^名詞/, /^picture/]],
  じ: [[/^名詞/, /^character|^letter/]],
  さけ: [[/^名詞/, /^alcohol/]],
  あう: [[/^動詞/, /^to meet/]],
  はいしゃ: [[/^名詞/, /^dentist/]],
  よくなる: [[/^動詞/, /^to (get|become) better/, "to get better; to improve"]],
  しぬ: [[/^動詞/, /^to die/]],
  なく: [[/^動詞/, /^to cry/]],
  アイス: [[/^名詞/, /^ice cream/]],
  携帯: [[/^名詞/, /^mobile phone/]],
  下げる: [[/^動詞/, /^to lower/]],
  渡す: [[/^動詞/, /^to hand over/]],
  急行: [[/^名詞/, /^express/]],
  快速: [[/^名詞/, /^rapid-service/]],
  不可: [[/^名詞/, /^not allowed/]],
  段差: [[/^名詞/, /level/, "step; bump; difference in level"]],
  代: [[/接尾/, /^charge/, "charge; fee; cost"]],
  すごく: [[/^形容詞|^副詞/, /^awfully; very/]],
  あげる: [[/^動詞/, /^to give$/]],
  いける: [[/^動詞/, /^to be able to go/, "to be able to go; to be good enough (いけない: must not, bad)"]],
  いる: [[/^動詞.*五段/, /^to be needed/]],
  すむ: [[/^動詞/, /^to live/]],
  もうすぐ: [[/./, /^soon/, "soon; before long; nearly"]],
  ごめんなさい: [[/./, /^I'm sorry/, "I'm sorry; excuse me"]],
  ござる: [[/./, /^to be/, "to be; to have (very polite, as in ございます)"]],
  らっしゃる: [[/./, /^to come/, "to come; to go; to be (respectful, short for いらっしゃる)"]],
};

// The verb that a potential comes from: 飲む for 飲める.
const FROM_E = new Map([..."えうけくげぐせすてつねぬへふべぶめむれる"].flatMap((char, i, all) => (i % 2 ? [] : [[char, all[i + 1]!] as const])));
function ableTo(base: string): string | undefined {
  const stem = FROM_E.get(base.at(-2) ?? "");
  return base.length > 2 && base.endsWith("る") && stem ? base.slice(0, -2) + stem : undefined;
}

// `found` with what is mostly meant put first. `find` looks another word up, for one the dictionary
// lists only in another form: お寺 as 寺, 眠れる as 眠る.
export function usualFirst(found: Entry[], word: Asked, find: (written: string) => Entry[]): Entry[] {
  const kind = [word.pos, word.detail, word.conjugation].join();
  // にじ that is a time is no rainbow, though the dictionary has only that.
  if (word.meaning && /^\p{Script=Hiragana}+$/u.test(word.base)) return [{ kanji: [], kana: [word.base], meanings: [word.meaning] }, ...found];
  const usual = MEANT[word.base]?.find(([when]) => when.test(kind));
  if (usual) {
    const [, meaning, own] = usual;
    const entry = found.find((e) => e.meanings.some((m) => meaning.test(m)));
    if (entry) {
      const first = entry.meanings.find((m) => meaning.test(m))!;
      const rest = entry.meanings.filter((m) => m !== first);
      return [{ ...entry, meanings: [first, ...rest] }, ...found.filter((e) => e !== entry)];
    }
    if (own) return [{ kanji: [], kana: [word.base], meanings: [own] }, ...found];
  }
  if (found.length > 0) return found;
  if (word.pos === "動詞" && word.conjugation?.startsWith("一段")) {
    const plain = ableTo(word.base);
    const verbs = plain ? find(plain).filter((e) => !e.pos || e.pos.some((p) => p.startsWith("v5"))) : [];
    return verbs.map((e) => ({ ...e, meanings: e.meanings.map((m) => m.replace(/^to /, "can ")) }));
  }
  // Only for a word of the splitter's, which has a reading: お酒 put together from two is no word to tell of.
  if (word.pos === "名詞" && word.reading && /^[おご]\p{Script=Han}/u.test(word.base)) return find(word.base.slice(1));
  return found;
}
