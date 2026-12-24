// Words that are read one way or another by what stands around them: 窓が開く is あく but 本を開く ひらく,
// a curry is からい and a parting つらい. The word splitter has one of the two for all of them.
import type kuromoji from "kuromoji";

type Token = kuromoji.IpadicFeatures;

const FOOD = /料理|カレー|味|食|キムチ|スープ|ラーメン|ソース|唐辛子|わさび|ワサビ|カラシ|鍋|韓国|中華|舌|麺|タレ|大根|漬/;
const GROCERIES = /魚|肉|野菜|果物|花|買|朝|食|築地|新鮮|店|売/;
const TRADE = /株|金融|労働|経済|国際|海外|世界|国内|開拓|独占|価格|原理|調査|拡大/;
// What one gives up, rather than brings to a stop.
const GIVEN_UP = /^(仕事|会社|学校|タバコ|たばこ|煙草|酒|お酒|話|けんか|喧嘩|練習|バイト|アルバイト|いたずら|悪口)$/;
// What becomes less full, rather than free.
const EMPTIED = /^(腹|お腹|おなか|電車|バス|道|道路|車内|店内)$/;
const EMPTY = /^(箱|瓶|びん|ビン|缶|コップ|財布|容器|バケツ|皿|グラス|ペットボトル|袋|冷蔵庫|ボトル|鞄|かばん|バッグ)$/;
// Where 所 is ジョ and not ショ.
const JO = /^(喫煙|案内|休憩|洗面|避難|停留|保育|撮影|発電|給水|変電|研修|集積|売)$/;
const HONOUR = /^(名|名誉|栄光|神聖|家名)$/;
const COMPARED = /^(いい|良い|よい|悪い|早い|速い|安い|高い|好き|便利|簡単|楽|多い|大きい|小さい|強い|近い|正しい)$/;

const BLOOMS = /^(花|桜|つぼみ|蕾|傘|会|差|心|本)$/;
const DOOR = /^(店|お店|銀行|郵便局|図書館|デパート|スーパー|窓|ドア|扉|戸|門|玄関)$/;
const TRAVEL = /^(歩い?|歩く|徒歩|車|バス|電車|自転車|タクシー|走っ?|走る|走って)$/;
const PLACE = /^(道|場所|所|ところ|公園|山|森|通り|路地|街|町|駅|夜道|山道)$/;
const PERSON = /(人|者|客|員|一人|二人|大人|年寄り|女性|男性)$/;

// 店は十時に開く: what opens is told further on.
const opens = (tokens: Token[]) =>
  tokens.some((token, i) => DOOR.test(token.surface_form) && /^[はがも]$/.test(tokens[i + 1]?.surface_form ?? "")) && !tokens.some((token) => token.surface_form === "を");

const start = (reading: string | undefined, from: string, to: string) => (reading?.startsWith(from) ? to + reading.slice(from.length) : undefined);

// The reading of a word that has more than one, or nothing when the splitter's will do.
export function readingInContext(tokens: Token[], i: number): string | undefined {
  const token = tokens[i]!;
  const { surface_form: surface, basic_form: base, reading, pos } = token;
  const said = (place: number) => tokens[place]?.surface_form ?? "";
  const [before, after] = [said(i - 1), said(i + 1)];
  const about = said(i - 2);
  const nearby = (pattern: RegExp) => tokens.some((other, place) => place !== i && pattern.test(other.surface_form));

  switch (base) {
    case "開く":
      // 会が開かれる is held, and 花が開く is ひらく as well.
      if (after === "れ" || after === "れる" || BLOOMS.test(about)) return undefined;
      return before === "が" || (opens(tokens) && before !== "を") ? start(reading, "ヒラ", "ア") : undefined;
    case "空く":
      if (!/^[がはも]$/.test(before)) return undefined;
      return EMPTIED.test(about) ? start(reading, "ア", "ス") : start(reading, "ス", "ア");
    case "辛い":
      return nearby(FOOD) ? start(reading, "ツラ", "カラ") : undefined;
    case "描く":
      // A picture is drawn, a scene depicted.
      return /絵|図|線|丸|似顔/.test(about) ? start(reading, "エガ", "カ") : undefined;
    case "止める":
      return before === "を" && GIVEN_UP.test(about) ? start(reading, "ト", "ヤ") : undefined;
    case "汚す":
      return HONOUR.test(about) ? undefined : start(reading, "ケガ", "ヨゴ");
  }
  switch (surface) {
    case "来ら":
      return after.startsWith("れ") ? "コラ" : undefined;
    case "角":
      return pos === "名詞" && token.pos_detail_1 !== "接尾" ? "カド" : undefined;
    case "市場":
      return nearby(GROCERIES) && !nearby(TRADE) ? "イチバ" : undefined;
    case "家":
      return tokens[i - 1]?.pos_detail_2 === "人名" ? "ケ" : undefined;
    case "後":
      return before === "の" ? "アト" : undefined;
    case "空":
      return (after === "の" && EMPTY.test(said(i + 2))) || (/^[がはも]$/.test(before) && EMPTY.test(about)) ? "カラ" : undefined;
    case "方":
      // その方は is that person, その方がいい that way.
      if (/^[こそあど]の$/.test(before)) return /^([はにへをとも、。]|です|でし|だ)$/.test(after) || (after === "が" && !COMPARED.test(said(i + 2))) ? "カタ" : undefined;
      // 日本の方 is who comes from there.
      if (before !== "の" || !(PERSON.test(about) || tokens[i - 2]?.pos_detail_3 === "国")) return undefined;
      return /^([はにへをとも、。]|です|でし|だ|)$/.test(after) ? "カタ" : undefined;
    case "北の方":
      return "キタノホウ";
    case "頃":
      return /[時分日月年半]$/.test(before) ? "ゴロ" : undefined;
    // On menus and signs.
    case "丼":
      return tokens[i - 1]?.pos === "名詞" ? "ドン" : undefined;
    case "牛":
      return after === "丼" ? "ギュウ" : undefined;
    case "盛":
      return /^(並|大|特|中|小)$/.test(before) ? "モリ" : undefined;
    case "所":
      return JO.test(before) ? "ジョ" : undefined;
    case "女":
      return after === "湯" ? "オンナ" : undefined;
    case "男":
      return after === "湯" ? "オトコ" : undefined;
    case "小人":
      return nearby(/大人|円|料金/) ? "ショウニン" : undefined;
    case "々":
      // 昔々 is cut in two.
      return tokens[i - 1]?.reading;
    case "鶏":
      return nearby(/揚げ|揚|焼|肉|料理|定食|スープ/) ? "トリ" : undefined;
    case "一":
      return after === "丁" ? "イッ" : after === "口" ? "ヒト" : undefined;
    case "十分":
      // Ten minutes of walking or driving, and not enough of it.
      return (/^[てで]$/.test(before) && TRAVEL.test(about)) || (/^(約|あと|およそ)$/.test(before) && after !== "な") ? "ジュップン" : undefined;
    case "表":
      return after === "に" && /^(出|立)/.test(said(i + 2)) ? "オモテ" : undefined;
    case "米":
      // On its own it is rice, and America only in the news.
      return tokens.length === 1 ? "コメ" : undefined;
    case "人気":
      return after === "の" && said(i + 2) === "ない" && PLACE.test(said(i + 3)) ? "ヒトケ" : undefined;
    case "行き止まり":
      return "イキドマリ";
    // この先行き止まり is cut in the wrong place.
    case "先行き":
      return after === "止まり" ? "サキイキ" : undefined;
    case "行き":
      return pos === "名詞" && tokens[i - 1]?.pos === "名詞" ? "ユキ" : undefined;
    case "止まり":
      return before === "先行き" ? "ドマリ" : undefined;
    case "夜中":
      return "ヨナカ";
    case "試":
      return after === "着" ? "シ" : undefined;
    case "薬":
      // 頭痛薬 is やく, but what comes after how often it is taken stands alone.
      return before === "風邪" ? "グスリ" : /[回錠日度]$/.test(before) ? "クスリ" : undefined;
    case "物":
      return before === "洗濯" ? "モノ" : undefined;
    case "唐":
      return after.startsWith("揚") ? "カラ" : undefined;
    case "木の下":
      return "キノシタ";
  }
  return undefined;
}
