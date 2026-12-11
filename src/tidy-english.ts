// English typed quickly on a phone, all small letters and without apostrophes or a full stop, throws
// FuguMT: "could i get a coffee without sugar please" came back as "take the coffee away", while
// "Could I get a coffee without sugar please?" comes back right. So the text is tidied first.

// Short forms written without their apostrophe. Words that are also words of their own, such as
// "its", "were", "ill" or "id", are left alone.
const SHORT: Record<string, string> = {
  im: "I'm", ive: "I've",
  dont: "don't", doesnt: "doesn't", didnt: "didn't",
  cant: "can't", couldnt: "couldn't", wont: "won't", wouldnt: "wouldn't", shouldnt: "shouldn't",
  isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't",
  havent: "haven't", hasnt: "hasn't", hadnt: "hadn't",
  thats: "that's", whats: "what's", wheres: "where's", theres: "there's", heres: "here's",
  youre: "you're", theyre: "they're", youve: "you've", theyve: "they've",
  wanna: "want to", gonna: "going to", gotta: "have to",
};

// Words a question usually starts with.
const ASKING = /^(can|could|would|will|shall|should|may|might|do|does|did|is|are|was|were|am|have|has|what|where|when|why|how|who|whom|whose|which)\b/i;

export function tidyEnglish(sentence: string): string {
  let text = sentence.trim().replace(/\s+/g, " ");
  if (!text) return text;
  // "i" alone, and in i'm, i've, i'll and i'd.
  text = text.replace(/\b[A-Za-z]+\b/g, (word) => (word === "i" ? "I" : (SHORT[word.toLowerCase()] ?? word)));
  text = text[0]!.toUpperCase() + text.slice(1);
  if (!/[.!?。！？]["')\]]*$/.test(text)) text += ASKING.test(text) ? "?" : ".";
  return text;
}

// The model is made for one sentence at a time and drops part of a longer text. A full stop ends a
// sentence only when a space follows and the word before is not a title like "Mr.".
export function englishSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[!?]["')\]]*)\s+|(?<=(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e))\.["')\]]*)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
