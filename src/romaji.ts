const table = new Map<string, string>();

function add(kana: string, romaji: string) {
  const sounds = romaji.split(" ");
  [...kana].forEach((char, i) => table.set(char, sounds[i]!));
}

add("あいうえおぁぃぅぇぉ", "a i u e o a i u e o");
add("かきくけこがぎぐげご", "ka ki ku ke ko ga gi gu ge go");
add("さしすせそざじずぜぞ", "sa shi su se so za ji zu ze zo");
add("たちつてとだぢづでど", "ta chi tsu te to da ji zu de do");
add("なにぬねの", "na ni nu ne no");
add("はひふへほばびぶべぼぱぴぷぺぽ", "ha hi fu he ho ba bi bu be bo pa pi pu pe po");
add("まみむめも", "ma mi mu me mo");
add("やゆよゃゅょ", "ya yu yo ya yu yo");
add("らりるれろ", "ra ri ru re ro");
add("わゐゑをんゎゔゕゖ", "wa wi we wo n wa vu ka ke");

// Contracted sounds: an i-row kana followed by a small ya, yu or yo.
for (const kana of "きぎしじちぢにひびぴみり") {
  const base = table.get(kana)!.slice(0, -1);
  const glide = ["sh", "ch", "j"].includes(base) ? "" : "y";
  [..."ゃゅょ"].forEach((small, i) => table.set(kana + small, base + glide + "auo"[i]));
}

// Combinations used mostly for foreign words.
const foreign =
  "ふぁ:fa ふぃ:fi ふぇ:fe ふぉ:fo てぃ:ti でぃ:di とぅ:tu どぅ:du しぇ:she じぇ:je ちぇ:che " +
  "うぃ:wi うぇ:we うぉ:wo ゔぁ:va ゔぃ:vi ゔぇ:ve ゔぉ:vo";
for (const pair of foreign.split(" ")) {
  const [kana, romaji] = pair.split(":");
  table.set(kana!, romaji!);
}

// Katakana sits 0x60 code points above hiragana.
function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function toRomaji(text: string): string {
  // NFKC is applied to half-width katakana only, so other characters stay untouched.
  const chars = [...text.replace(/[ｦ-ﾟ]+/g, (s) => s.normalize("NFKC"))];
  const kana = [...toHiragana(chars.join(""))];
  let result = "";
  let double = false; // a small tsu is waiting for the next consonant
  let vowel = ""; // vowel of the previous kana, repeated by the long vowel mark
  let afterN = false;

  for (let i = 0; i < kana.length; i++) {
    if (kana[i] === "っ") {
      double = true;
      continue;
    }
    const pair = table.get(kana[i]! + (kana[i + 1] ?? ""));
    const sound = pair ?? table.get(kana[i]!);
    if (pair) i++;

    if (sound === undefined) {
      const char = chars[i]!;
      result += char === "ー" && vowel ? vowel : char;
      if (char !== "ー") vowel = "";
      double = afterN = false;
      continue;
    }
    if (afterN && /^[aiueoy]/.test(sound)) result += "'";
    if (double && !/^[aiueon]/.test(sound)) {
      result += sound.startsWith("ch") ? "t" : sound[0];
    }
    result += sound;
    double = false;
    afterN = kana[i] === "ん";
    vowel = /[aiueo]$/.test(sound) ? sound.slice(-1) : "";
  }
  return result;
}
