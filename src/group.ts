import { scriptOf, type Script } from "./script";

export type Segment = { text: string; script: Script };

export function groupByScript(text: string): Segment[] {
  const segments: Segment[] = [];
  // NFC merges a kana and a separate voicing mark into one character.
  for (const char of text.normalize("NFC")) {
    const script = scriptOf(char);
    const last = segments.at(-1);
    if (last?.script === script) last.text += char;
    else segments.push({ text: char, script });
  }
  return segments;
}
