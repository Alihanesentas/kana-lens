// Verbs that come in twos: 窓を開ける is what someone does to a window, 窓が開く what the window does.
// Learners mix them up, so a card of one shows the other, each with a noun and its particle.
import type { Entry } from "./dictionary";
import { element, withReadings } from "./dom";
import { toHiragana } from "./script";
import type { Word } from "./words";

type Side = { verb: string; kana: string };
export type VerbPair = { noun: string; does: Side; happens: Side };

// A noun, the verb for what is done to it, and the verb for what it does.
const PAIRS: VerbPair[] = `
窓 開ける あける 開く あく
窓 閉める しめる 閉まる しまる
電気 付ける つける 付く つく
電気 点ける つける 点く つく
電気 消す けす 消える きえる
水 出す だす 出る でる
お茶 入れる いれる 入る はいる
会議 始める はじめる 始まる はじまる
仕事 終える おえる 終わる おわる
仕事 続ける つづける 続く つづく
車 止める とめる 止まる とまる
車 動かす うごかす 動く うごく
人 集める あつめる 集まる あつまる
予定 変える かえる 変わる かわる
予定 決める きめる 決まる きまる
値段 上げる あげる 上がる あがる
値段 下げる さげる 下がる さがる
幕 下ろす おろす 下りる おりる
お金 落とす おとす 落ちる おちる
木 倒す たおす 倒れる たおれる
木 折る おる 折れる おれる
紙 切る きる 切れる きれる
紙 破る やぶる 破れる やぶれる
皿 割る わる 割れる われる
時計 壊す こわす 壊れる こわれる
時計 直す なおす 直る なおる
病気 治す なおす 治る なおる
服 汚す よごす 汚れる よごれる
服 乾かす かわかす 乾く かわく
髪 伸ばす のばす 伸びる のびる
体 温める あたためる 温まる あたたまる
部屋 暖める あたためる 暖まる あたたまる
部屋 片付ける かたづける 片付く かたづく
スープ 冷ます さます 冷める さめる
ビール 冷やす ひやす 冷える ひえる
お湯 沸かす わかす 沸く わく
肉 焼く やく 焼ける やける
パン 焦がす こがす 焦げる こげる
氷 溶かす とかす 溶ける とける
問題 解く とく 解ける とける
子供 起こす おこす 起きる おきる
問題 起こす おこす 起こる おこる
子供 育てる そだてる 育つ そだつ
子供 泣かす なかす 泣く なく
子供 乗せる のせる 乗る のる
子供 並べる ならべる 並ぶ ならぶ
子供 帰す かえす 帰る かえる
子供 通す とおす 通る とおる
子供 驚かす おどろかす 驚く おどろく
子供 助ける たすける 助かる たすかる
鍵 見つける みつける 見つかる みつかる
鍵 掛ける かける 掛かる かかる
鍵 無くす なくす 無くなる なくなる
数 増やす ふやす 増える ふえる
数 減らす へらす 減る へる
家 建てる たてる 建つ たつ
旗 立てる たてる 立つ たつ
犬 逃がす にがす 逃げる にげる
鳥 飛ばす とばす 飛ぶ とぶ
音 鳴らす ならす 鳴る なる
音 聞く きく 聞こえる きこえる
山 見る みる 見える みえる
計画 進める すすめる 進む すすむ
場所 移す うつす 移る うつる
写真 写す うつす 写る うつる
荷物 届ける とどける 届く とどく
荷物 残す のこす 残る のこる
本 戻す もどす 戻る もどる
本 返す かえす 返る かえる
枝 曲げる まげる 曲がる まがる
糸 繋ぐ つなぐ 繋がる つながる
歯 抜く ぬく 抜ける ぬける
こま 回す まわす 回る まわる
火 燃やす もやす 燃える もえる
味 加える くわえる 加わる くわわる
道 広げる ひろげる 広がる ひろがる
涙 流す ながす 流れる ながれる
話 伝える つたえる 伝わる つたわる
力 強める つよめる 強まる つよまる
手 離す はなす 離れる はなれる
手 濡らす ぬらす 濡れる ぬれる
手 痛める いためる 痛む いたむ
穴 埋める うめる 埋まる うまる
姿 隠す かくす 隠れる かくれる
組 分ける わける 分かれる わかれる
皿 重ねる かさねる 重なる かさなる
時間 合わせる あわせる 合う あう`
  .trim()
  .split("\n")
  .map((line) => {
    const [noun, doing, doingKana, happening, happeningKana] = line.split(" ") as [string, string, string, string, string];
    return { noun, does: { verb: doing, kana: doingKana }, happens: { verb: happening, kana: happeningKana } };
  });

// By the verb as the dictionary writes it, or, for one written in kana, by the kanji its first entry has.
export function pairOf(word: Word, entries: Entry[]): VerbPair | undefined {
  if (word.pos !== "動詞") return undefined;
  const written = /\p{Script=Han}/u.test(word.base) ? [word.base] : (entries[0]?.kanji ?? []);
  // 開く may be ひらく as well, which people do, and 止める may be やめる.
  const fits = ({ verb, kana }: Side) => written.includes(verb) && toHiragana(word.reading)[0] === kana[0];
  return PAIRS.find(({ does, happens }) => fits(does) || fits(happens));
}

export function pairTable({ noun, does, happens }: VerbPair): HTMLElement {
  const table = element("table", "", "forms pair");
  const body = element("tbody");
  const row = (label: string, particle: string, { verb, kana }: Side) => {
    const line = element("tr");
    const value = element("td");
    value.lang = "ja";
    value.append(noun + particle, ...withReadings(verb, kana));
    line.append(element("th", label), value);
    return line;
  };
  body.append(row("someone does it", "を", does), row("it happens", "が", happens));
  table.append(body);
  return table;
}
