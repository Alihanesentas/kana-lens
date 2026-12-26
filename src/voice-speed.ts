// Listening to the same words again plays them slowly, as Google Translate does.
import type { Speak } from "./speech";

const SLOW = 0.65;
// After this long it is not "again" any more.
const AGAIN_MS = 30_000;

// `rate` is how fast the words last asked for are to be played.
export function slowerAgain(speak: Speak): { speak: Speak; rate: () => number } {
  let last = "";
  let at = 0;
  let rate = 1;
  const again: Speak = (text) => {
    const now = Date.now();
    rate = text === last && now - at < AGAIN_MS && rate === 1 ? SLOW : 1;
    last = text;
    at = now;
    speak(text);
  };
  if (speak.prepare) again.prepare = (texts) => speak.prepare?.(texts);
  return { speak: again, rate: () => rate };
}
