// The particles of the sentence being read, left out one by one for the reader to put back.
import { action, element } from "./dom";
import type { Word } from "./words";

const WHAT: Record<string, string> = {
  は: "marks the topic",
  が: "marks the subject",
  を: "marks the object",
  に: "marks a goal, a time or where something is",
  で: "marks where or with what it is done, or links “is” to what follows",
  へ: "marks the direction",
  と: "marks who or what goes along, or what is said",
  から: "marks where or when it starts",
  まで: "marks where or when it ends",
  も: "means “also”",
  の: "links two nouns",
  や: "lists some of several things",
};
const ALL = Object.keys(WHAT);
// Those that could often stand in the same place and leave a good sentence.
const ALSO: Record<string, string[]> = {
  は: ["が", "も", "を", "の", "と", "や"],
  が: ["は", "も", "を", "の", "と", "や"],
  を: ["は", "が", "も", "の", "や"],
  も: ["は", "が", "を", "の", "と", "や"],
  に: ["へ", "まで", "も"],
  へ: ["に", "まで", "も"],
  で: ["も", "や"],
  と: ["や", "の", "は", "が", "も"],
  や: ["と", "の", "は", "が", "も"],
  から: ["まで", "を", "も", "に"],
  まで: ["から", "に", "へ", "も"],
  の: ["は", "が", "も", "を", "と", "や"],
};
const CHOICES = 4;
const GAP = "＿";

// Which words are particles with a role. て, sentence endings and the が of "but" are not.
export function particlesOf(words: Word[]): number[] {
  return words.flatMap((word, i) => {
    if (word.pos !== "助詞" || !(word.base in WHAT) || ["接続助詞", "終助詞"].includes(word.detail ?? "")) return [];
    // のに is one word, "although", cut in two.
    const before = words[i - 1];
    return word.base === "に" && before?.base === "の" && before.detail === "非自立" ? [] : [i];
  });
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const rest = [...list];
  return list.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]!);
}

export function choicesFor(particle: string, random: () => number, not: string[] = []): string[] {
  const others = ALL.filter((p) => p !== particle && !ALSO[particle]!.includes(p) && !not.includes(p));
  return shuffled([particle, ...shuffled(others, random).slice(0, CHOICES - 1)], random);
}

type Piece = { text: string; word?: number };

// The text cut at its particles, with everything between them kept as it is.
function pieces(text: string, words: Word[], asked: number[]): Piece[] {
  const cut: Piece[] = [];
  let at = 0;
  let from = 0;
  words.forEach((word, i) => {
    const found = text.indexOf(word.surface, at);
    if (found < 0) return;
    at = found + word.surface.length;
    if (!asked.includes(i)) return;
    if (found > from) cut.push({ text: text.slice(from, found) });
    cut.push({ text: word.surface, word: i });
    from = at;
  });
  if (from < text.length) cut.push({ text: text.slice(from) });
  return cut;
}

function practice(text: string, words: Word[], random: () => number): HTMLElement {
  const node = element("div", "", "practice");
  const cut = pieces(text, words, particlesOf(words));
  const asked = cut.flatMap((piece) => (piece.word === undefined ? [] : [piece.word]));
  const line = element("p", "", "text");
  line.lang = "ja";
  const choices = element("div", "", "choices");
  const status = element("p");
  status.setAttribute("role", "status");
  const hasTopic = words.some((w) => w.base === "は" && w.pos === "助詞");
  let done = 0;
  let clean = 0;

  function draw() {
    line.replaceChildren(
      ...cut.map((piece) => {
        if (piece.word === undefined) return document.createTextNode(piece.text);
        const nth = asked.indexOf(piece.word);
        return element("span", nth < done ? piece.text : GAP, nth === done ? "gap now" : "gap");
      }),
    );
  }

  // The button pressed goes away or rests: the keyboard stays with the practice.
  const hold = () => node.contains(document.activeElement) && node.focus({ preventScroll: true });

  function ask() {
    draw();
    const i = asked[done]!;
    const right = words[i]!;
    // Nearly any noun could be the topic when there is none yet, or own the noun after it.
    const not = [...(hasTopic ? [] : ["は"]), ...(words[i + 1]?.pos === "名詞" ? ["の"] : [])];
    let missed = false;
    hold();
    choices.replaceChildren(
      ...choicesFor(right.base, random, not).map((particle) => {
        const button = action(particle, () => {
          if (particle !== right.base) {
            missed = true;
            hold();
            button.disabled = true;
            status.textContent = `Not ${particle} in this sentence. Try another.`;
            return;
          }
          done++;
          if (!missed) clean++;
          status.textContent = `${particle} ${WHAT[particle]}.`;
          if (done < asked.length) ask();
          else finish();
        });
        button.lang = "ja";
        return button;
      }),
    );
  }

  function finish() {
    draw();
    const count = clean === asked.length ? `All ${clean}` : `${clean} of ${asked.length}`;
    status.textContent += asked.length > 1 ? ` ${count} right the first time.` : "";
    const again = element("div", "", "controls");
    again.append(action("Again", start, "toggle"));
    hold();
    choices.replaceChildren();
    choices.after(again);
  }

  function start() {
    done = clean = 0;
    status.textContent = "";
    hold();
    node.replaceChildren(line, choices, status);
    ask();
  }
  node.tabIndex = -1;
  start();
  return node;
}

// Puts the practice in place of the sentence, whose readings and roles would give the answers away.
export function particleButton(text: string, words: Word[], sentence: HTMLElement, random = Math.random): HTMLButtonElement | undefined {
  if (particlesOf(words).length === 0) return undefined;
  let shown: HTMLElement | undefined;
  const button = action("Particles", () => {
    shown?.remove();
    shown = shown ? undefined : practice(text, words, random);
    if (shown) sentence.append(shown);
    sentence.classList.toggle("practising", Boolean(shown));
    button.setAttribute("aria-pressed", String(Boolean(shown)));
  }, "toggle");
  button.title = "Put the particles back";
  button.setAttribute("aria-pressed", "false");
  return button;
}
