// The gojūon table: one row per consonant, empty places kept so the vowels line up.
export const KANA_ROWS: string[][] = [
  "あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも",
  "や ゆ よ", "らりるれろ", "わ   を", "ん    ",
  "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ",
].map((row) => [...row].map((c) => (c === " " ? "" : c)));
