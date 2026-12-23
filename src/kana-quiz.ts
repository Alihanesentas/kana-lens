// Learning the kana by being asked: a few at first, then row by row, the missed ones more often.
import { action, element, listenButton } from "./dom";
import { KANA_ROWS } from "./kana-rows";
import { toRomaji } from "./romaji";
import type { Store } from "./saved";
import { toHiragana, toKatakana } from "./script";
import type { Speak } from "./speech";

// Right answers in a row until a kana counts as learned.
const LEARNED = 2;
const FIRST_ROWS = 2;
const CHOICES = 4;
const ROWS = KANA_ROWS.map((row) => row.filter(Boolean));
const ALL = ROWS.flat();

// Kana that are easily taken for each other.
const LOOK_ALIKE = {
  hiragana: ["さきち", "ぬめ", "はほけ", "まも", "るろ", "われね", "いり", "こに", "しつ", "うら", "あお", "たに", "くへ", "そて", "ばぼ", "ざぎぢ"],
  katakana: ["シツ", "ソンノ", "クタケ", "ウワフラ", "コユロ", "ヌスメ", "アマム", "チテ", "ナメ", "ルレ", "セヤ", "オホ", "ヲヨ", "ジヅ", "グダ", "ゾ"],
};

// How well each kana is known, kept on the device. Kana are named by their hiragana in both scripts.
export function kanaProgress(store?: Store, katakana = false) {
  const key = katakana ? "kana-katakana" : "kana-hiragana";
  const streaks = new Map<string, number>();
  try {
    const saved: unknown = JSON.parse(store?.getItem(key) ?? "{}");
    for (const [kana, streak] of Object.entries(saved ?? {})) {
      if (ALL.includes(kana) && typeof streak === "number") streaks.set(kana, streak);
    }
  } catch {
    // A broken entry is replaced by the next answer.
  }
  const learned = (kana: string) => (streaks.get(kana) ?? 0) >= LEARNED;

  // The first rows, and one more each time all of them are learned.
  function asked(): string[] {
    const open = ROWS.findIndex((row, i) => i >= FIRST_ROWS - 1 && !ROWS.slice(0, i + 1).flat().every(learned));
    return ROWS.slice(0, open < 0 ? ROWS.length : open + 1).flat();
  }

  return {
    asked,
    learned: () => ALL.filter(learned).length,
    // One not learned yet most of the time, and now and then a learned one, so it is not forgotten.
    next(last: string | undefined, random: () => number): string {
      const others = asked().filter((kana) => kana !== last);
      const fresh = others.filter((kana) => !learned(kana));
      const from = fresh.length > 0 && (random() < 0.75 || fresh.length === others.length) ? fresh : others;
      return from[Math.floor(random() * from.length)]!;
    },
    answer(kana: string, right: boolean) {
      // Known the first time it is asked, it was learned before.
      const streak = streaks.has(kana) ? streaks.get(kana)! + 1 : LEARNED;
      streaks.set(kana, right ? Math.min(streak, LEARNED) : 0);
      try {
        store?.setItem(key, JSON.stringify(Object.fromEntries(streaks)));
      } catch (error) {
        // Private browsing can refuse to store; the quiz still works until the page closes.
        console.error(error);
      }
    },
  };
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const rest = [...list];
  return list.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]!);
}

// Four sounds with the right one among them: first those of look-alikes, then others. じ and ぢ sound
// the same, so sounds are compared and not kana.
function soundsFor(kana: string, katakana: boolean, random: () => number): string[] {
  const alike = LOOK_ALIKE[katakana ? "katakana" : "hiragana"].map(toHiragana).filter((group) => group.includes(kana));
  const others = [...shuffled([...alike.join("")], random), ...shuffled(ALL, random)];
  const sounds = [...new Set([kana, ...others].map(toRomaji))].slice(0, CHOICES);
  return shuffled(sounds, random);
}

type Options = { katakana?: boolean; store?: Store; speak?: Speak; random?: () => number };

export function kanaQuiz({ katakana = false, store, speak, random = Math.random }: Options = {}): HTMLElement {
  const node = element("section", "", "quiz review");
  node.setAttribute("aria-label", "Kana quiz");
  const progress = kanaProgress(store, katakana);
  const count = element("p", "", "count");
  const front = element("p", "", `front ${katakana ? "katakana" : "hiragana"}`);
  front.lang = "ja";
  const choices = element("div", "", "choices");
  const status = element("p");
  status.setAttribute("role", "status");
  const after = element("div", "", "controls");
  let kana: string | undefined;

  function ask(message = "") {
    kana = progress.next(kana, random);
    const sound = toRomaji(kana);
    front.textContent = katakana ? toKatakana(kana) : kana;
    count.textContent = `${progress.learned()} of ${ALL.length} learned`;
    status.textContent = message;
    after.replaceChildren();
    choices.replaceChildren(...soundsFor(kana, katakana, random).map((choice) => action(choice, (event) => {
      if (choice === sound) return right();
      missed(event.currentTarget as HTMLButtonElement, sound);
    })));
  }

  function right() {
    const before = progress.learned();
    progress.answer(kana!, true);
    const finished = before < ALL.length && progress.learned() === ALL.length;
    // The button pressed goes away with its question; the keyboard stays with the quiz.
    const held = node.contains(document.activeElement);
    ask(finished ? `Every ${katakana ? "katakana" : "hiragana"} learned. Keep going to stay sharp.` : "");
    if (held) node.focus({ preventScroll: true });
  }

  function missed(pressed: HTMLButtonElement, sound: string) {
    progress.answer(kana!, false);
    pressed.classList.add("wrong");
    choices.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
      if (button.textContent === sound) button.classList.add("right");
    });
    count.textContent = `${progress.learned()} of ${ALL.length} learned`;
    status.textContent = `${front.textContent} is ${sound}.`;
    const next = action("Next", () => {
      ask();
      node.focus({ preventScroll: true });
    }, "primary");
    if (speak) after.append(listenButton(speak, front.textContent!, `Listen to ${front.textContent}`));
    after.append(next);
    next.focus({ preventScroll: true });
  }

  // 1 to 4 choose like the buttons.
  node.tabIndex = -1;
  node.addEventListener("keydown", (event) => {
    if (/^[1-4]$/.test(event.key)) choices.querySelectorAll("button")[Number(event.key) - 1]?.click();
  });
  node.append(count, front, choices, status, after);
  ask();
  return node;
}
