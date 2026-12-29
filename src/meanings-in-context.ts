// What some everyday verbs mean goes by what they are done to: 薬を飲む is to take and no drinking, 傘を差す
// has nothing to shine, and かく writes a letter but sweats 汗.
import type { Word } from "./words";

type Sense = [of: RegExp, meaning: string];

const LIGHTS = /^(電気|でんき|テレビ|エアコン|クーラー|暖房|冷房|ストーブ|明かり|灯り|スイッチ|ライト|ラジオ)$/;
const WORKPLACE = /^(会社|大学|学校|部活|クラブ|サークル|高校|チーム)$/;
const SENSES: Record<string, Sense[]> = {
  かく: [[/^(汗|あせ)$/, "to sweat"], [/^いびき$/, "to snore"], [/^恥$/, "to be embarrassed; to lose face"]],
  差す: [[/^(傘|日傘)$/, "to put up (an umbrella)"], [/^目薬$/, "to put in (eye drops)"]],
  さす: [[/^(傘|かさ)$/, "to put up (an umbrella)"], [/^目薬$/, "to put in (eye drops)"]],
  むく: [[/^(皮|かわ|りんご|リンゴ|みかん|バナナ|じゃがいも|野菜|果物|玉ねぎ)$/, "to peel"]],
  切れる: [
    [/^(電池|充電|バッテリー|在庫|ガソリン|薬|牛乳|お金)$/, "to run out"],
    [/^(期限|賞味期限|消費期限|契約|有効期限|ビザ|保険)$/, "to expire"],
    [/^(電話|通信|回線|接続)$/, "to be cut off"],
  ],
  切る: [[/^(電話|でんわ)$/, "to hang up (the phone)"], [/^(電源|スイッチ|電気|エンジン|テレビ)$/, "to turn off"]],
  かける: [
    [/^(電話|でんわ)$/, "to make (a phone call)"],
    [/^(眼鏡|メガネ|めがね|サングラス)$/, "to put on, to wear (glasses)"],
    [/^(鍵|カギ|かぎ|ロック)$/, "to lock"],
    [/^(時間|お金|金|費用)$/, "to spend (time or money)"],
    [/^(塩|ソース|醤油|しょうゆ|水|お湯|ドレッシング|マヨネーズ|砂糖|ケチャップ)$/, "to pour or sprinkle (on)"],
    [/^(迷惑|心配|苦労|手間|負担)$/, "to cause (trouble, worry)"],
    [/^(音楽|曲|レコード|ＣＤ|CD)$/, "to play (music)"],
    [/^(エンジン|ブレーキ)$/, "to start (an engine); to put on (the brakes)"],
    [/^(アイロン|掃除機|ミシン)$/, "to use (an iron, a vacuum cleaner)"],
    [/^(椅子|いす|イス|ベンチ|ソファ|ソファー|席)$/, "to sit down (on)"],
  ],
  かかる: [[/^(電話|でんわ)$/, "to come in (a phone call)"], [/^(鍵|カギ|かぎ)$/, "to be locked"], [/^(病気|風邪|インフルエンザ)$/, "to catch (an illness)"], [/^エンジン$/, "to start (an engine)"]],
  取る: [[/^(年|歳)$/, "to grow old"], [/^(写真|しゃしん)$/, "to take (a photo)"], [/^(休み|休暇|有給|休憩)$/, "to take (time off)"], [/^(予約|よやく|席)$/, "to make (a reservation); to get (a seat)"], [/^(免許|資格|単位)$/, "to get (a licence, a credit)"], [/^連絡$/, "to get in touch"]],
  入る: [[/^(風呂|ふろ|お風呂|温泉|シャワー|おふろ)$/, "to take (a bath)"], [WORKPLACE, "to join; to enter (a school, a company)"]],
  入れる: [[/^(お茶|おちゃ|茶|コーヒー|紅茶|珈琲)$/, "to make (tea, coffee)"], [/^(電源|スイッチ)$/, "to switch on"]],
  つける: [[LIGHTS, "to turn on"], [/^[火ひ]$/, "to light (a fire, a cigarette)"], [/^(名前|題|タイトル|点|点数)$/, "to give (a name, a mark)"], [/^(日記|家計簿|記録)$/, "to keep (a diary)"]],
  付ける: [[LIGHTS, "to turn on"], [/^(名前|題|タイトル|点|点数)$/, "to give (a name, a mark)"], [/^(日記|家計簿|記録)$/, "to keep (a diary)"]],
  つく: [[LIGHTS, "to come on (a light, a machine)"], [/^(嘘|うそ|ウソ)$/, "to tell (a lie)"], [/^(ため息|溜息|溜め息)$/, "to sigh"], [/^(駅|家|空港|会社|学校)$/, "to arrive (at)"]],
  付く: [[LIGHTS, "to come on (a light, a machine)"]],
  出る: [[/^(電話|でんわ)$/, "to answer (the phone)"], [/^(授業|会議|試合|大会|結婚式|番組|テレビ)$/, "to take part (in); to appear (on)"], [/^(熱|咳|鼻水|血|汗)$/, "to have (a fever, a cough); to come out"]],
  出す: [[/^(手紙|てがみ|葉書|はがき|メール|年賀状)$/, "to send; to post"], [/^(宿題|しゅくだい|レポート|書類|課題|申込書|願書)$/, "to hand in"], [/^(熱)$/, "to run (a fever)"], [/^(アルバム|ＣＤ|CD|新曲)$/, "to bring out (a record)"]],
  飲む: [[/^(薬|くすり|錠剤|胃薬|風邪薬|頭痛薬)$/, "to take (medicine)"]],
  吸う: [[/^(タバコ|たばこ|煙草)$/, "to smoke"]],
  引く: [[/^(風邪|かぜ|カゼ)$/, "to catch (a cold)"], [/^(辞書|字引)$/, "to look up (in a dictionary)"], [/^線$/, "to draw (a line)"]],
  ひく: [[/^(風邪|かぜ|カゼ)$/, "to catch (a cold)"], [/^(辞書|字引)$/, "to look up (in a dictionary)"], [/^線$/, "to draw (a line)"], [/^(ピアノ|ギター|バイオリン)$/, "to play (the piano, the guitar)"]],
  受ける: [[/^(試験|しけん|テスト|面接|検査|授業|レッスン|手術)$/, "to take (an exam, a class); to undergo"]],
  立てる: [[/^(計画|予定|目標|対策)$/, "to make (a plan)"], [/^(音|物音)$/, "to make (a noise)"]],
  降りる: [[/^(電車|でんしゃ|バス|駅|車|タクシー|飛行機|地下鉄|新幹線)$/, "to get off; to get out of"]],
  空く: [[/^(お腹|腹|おなか)$/, "to get hungry"]],
  すく: [[/^(お腹|腹|おなか)$/, "to get hungry"]],
  打つ: [[/^(メール|文字|キーボード|文章)$/, "to type"], [/^注射$/, "to give (an injection)"]],
  消す: [[LIGHTS, "to turn off"], [/^[火ひ]$/, "to put out (a fire)"]],
  ふる: [[/^(て|手|くび|首|しっぽ|尻尾)$/, "to wave; to shake"]],
  くれる: [[/^[ひ日]$/, "to get dark"]],
  見る: [[/^(面倒)$/, "to look after"], [/^(夢)$/, "to have (a dream)"]],
  する: [[/^(ネクタイ|マスク|指輪|手袋|イヤリング|ピアス|ネックレス|時計|腕時計)$/, "to wear"]],
  沸く: [[/^(お?風呂)$/, "to be ready (a bath)"]],
  焼く: [[/^(魚|肉|パン|ケーキ|餅|お肉|クッキー|牛肉|卵|ステーキ|お好み焼き)$/, "to grill; to bake; to fry"]],
  上がる: [[/^(雨)$/, "to stop (rain)"]],
  落とす: [[/^(スピード|速度)$/, "to reduce (speed)"], [/^(単位)$/, "to fail (a class)"], [/^(汚れ|化粧|色)$/, "to remove (dirt, make-up)"]],
};

// The same verbs written in kana.
const IN_KANA: Record<string, string> = {
  きれる: "切れる", きる: "切る", とる: "取る", はいる: "入る", いれる: "入れる", でる: "出る", だす: "出す", のむ: "飲む", すう: "吸う",
  うける: "受ける", たてる: "立てる", おりる: "降りる", みる: "見る", やく: "焼く", けす: "消す", おとす: "落とす",
};

// かみ is paper, but one's hair is cut, washed and long.
const OF_HAIR = /^(きる|切る|あらう|洗う|そめる|染める|のびる|伸びる|ながい|長い|みじかい|短い|とかす|かわかす|乾かす)$/;

// The noun a verb is said of stands before its particle, and now and then something comes between
// them: 薬を三回飲む. Nothing is looked for beyond another verb or a comma.
const LINKS = /^[をがにはもで]$/;
function saidOf(words: Word[], i: number, of: RegExp): boolean {
  for (let place = i - 1; place > 0 && place >= i - 4; place--) {
    const word = words[place]!;
    if (word.pos === "助詞" && LINKS.test(word.surface)) {
      if (of.test(words[place - 1]!.surface)) return true;
    } else if (["動詞", "助動詞", "記号", "接続詞"].includes(word.pos)) return false;
  }
  return false;
}

export const inContext = (words: Word[]): Word[] =>
  words.map((word, i) => {
    // 二十代 and 80年代.
    if (word.surface === "代" && words[i - 1]?.detail === "数") return { ...word, meaning: "-ties: years of one’s age or of a century (二十代: twenties)" };
    if (word.surface === "かみ" && word.pos === "名詞" && /^[をがは]$/.test(words[i + 1]?.surface ?? "") && OF_HAIR.test(words[i + 2]?.base ?? "")) {
      return { ...word, meaning: "hair (on the head)" };
    }
    if (word.pos !== "動詞" || word.meaning) return word;
    const sense = (SENSES[word.base] ?? SENSES[IN_KANA[word.base] ?? ""])?.find(([of]) => saidOf(words, i, of));
    return sense ? { ...word, meaning: sense[1] } : word;
  });
