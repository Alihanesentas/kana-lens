// `prepare` is told the words on the screen, so a voice can make their sounds before they are asked for.
export type Speak = ((text: string) => void) & { prepare?: (texts: string[]) => void };

export type Player = { play: (audio: Blob) => void; stop: () => void };

// `rate` is asked for each sound: 1 is as spoken, less is slower.
export function audioPlayer(rate: () => number = () => 1): Player {
  let audio: HTMLAudioElement | undefined;
  const stop = () => {
    if (!audio) return;
    audio.pause();
    URL.revokeObjectURL(audio.src);
    audio = undefined;
  };
  return {
    stop,
    play: (sound) => {
      stop();
      audio = new Audio(URL.createObjectURL(sound));
      audio.preservesPitch = true;
      audio.playbackRate = rate();
      audio.play().catch(console.error);
    },
  };
}

// The signal stops a sound being made ahead when another is asked for.
export type Synthesize = (text: string, signal?: AbortSignal) => Promise<Blob>;

type Waiting = { text: string; resolve: (sound: Blob) => void; reject: (error: unknown) => void };

// Plays the sound of the text last asked for. The sounds of recent texts are kept, so a word
// heard again plays at once; `keep` bounds them, so a long session does not fill the memory.
// `prepare` makes the sounds of words on the screen before they are asked for. Sounds are made
// one at a time, those asked for first: a word asked for stops the one being made ahead.
export function rememberedSpeech(
  synthesize: Synthesize,
  player: Player,
  failed: (text: string, error: unknown) => void,
  keep = 100,
): Speak & { prepare: (texts: string[]) => void } {
  const sounds = new Map<string, Promise<Blob>>();
  const asked: Waiting[] = [];
  let ahead: string[] = [];
  let making: { waiting: Waiting; early: boolean; stop: AbortController } | undefined;
  let latest = 0;

  // The kept sound of the text, put back as the newest, or a new one that waits its turn.
  function sound(text: string): { sound: Promise<Blob>; waiting?: Waiting } {
    const kept = sounds.get(text);
    sounds.delete(text);
    if (kept) {
      sounds.set(text, kept);
      return { sound: kept };
    }
    let waiting!: Waiting;
    const made = new Promise<Blob>((resolve, reject) => (waiting = { text, resolve, reject }));
    // A failed sound is made again next time.
    made.catch(() => sounds.get(text) === made && sounds.delete(text));
    sounds.set(text, made);
    if (sounds.size > keep) sounds.delete(sounds.keys().next().value!);
    return { sound: made, waiting };
  }

  function next() {
    if (making) return;
    let waiting = asked.shift();
    const early = !waiting;
    if (!waiting) {
      let text: string | undefined;
      while ((text = ahead.shift()) !== undefined && sounds.has(text));
      if (text === undefined) return;
      waiting = sound(text).waiting!;
    }
    const stop = new AbortController();
    making = { waiting, early, stop };
    synthesize(waiting.text, stop.signal)
      .then(waiting.resolve, waiting.reject)
      .finally(() => {
        making = undefined;
        next();
      });
  }

  const speak = (text: string) => {
    const request = ++latest;
    player.stop();
    const { sound: made, waiting } = sound(text);
    if (waiting) {
      asked.push(waiting);
      if (making?.early) {
        // Made again later, before the rest.
        ahead.unshift(making.waiting.text);
        making.stop.abort();
      }
    } else if (making?.waiting.text === text) {
      making.early = false;
    }
    next();
    made.then(
      (audio) => request === latest && player.play(audio),
      (error) => {
        console.error(error);
        if (request === latest) failed(text, error);
      },
    );
  };
  speak.prepare = (texts: string[]) => {
    ahead = [...texts];
    next();
  };
  return speak;
}

type Voicevox = { url: string; speaker: number; player: Player; fetch?: typeof fetch; fallback?: Speak };

// VOICEVOX runs on the computer and makes far more natural Japanese speech than the system voice.
export function voicevoxSpeech({ url, speaker, player, fetch = globalThis.fetch, fallback }: Voicevox): Speak {
  async function synthesize(text: string): Promise<Blob> {
    const query = await fetch(`${url}/audio_query?text=${encodeURIComponent(text)}&speaker=${speaker}`, { method: "POST" });
    if (!query.ok) throw new Error(`VOICEVOX query failed: ${query.status}`);
    const body = JSON.stringify({ ...(await query.json()), speedScale: 0.9 });
    const sound = await fetch(`${url}/synthesis?speaker=${speaker}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!sound.ok) throw new Error(`VOICEVOX synthesis failed: ${sound.status}`);
    return sound.blob();
  }

  return rememberedSpeech(synthesize, player, (text) => fallback?.(text));
}

type Speaker = { name: string; styles: { name: string; id: number }[] };
export type VoicevoxVoice = { speaker: number; name: string };

// The engine's terms ask that the voice used be named, so its name is returned too.
export async function findVoicevox(url: string, fetch = globalThis.fetch): Promise<VoicevoxVoice | undefined> {
  try {
    const response = await fetch(`${url}/speakers`, { signal: AbortSignal.timeout(1000) });
    if (!response.ok) return undefined;
    const speakers: Speaker[] = await response.json();
    const chosen = speakers.find((s) => s.name === "冥鳴ひまり") ?? speakers[0];
    const style = chosen?.styles.find((s) => s.name === "ノーマル") ?? chosen?.styles[0];
    return chosen && style ? { speaker: style.id, name: chosen.name } : undefined;
  } catch {
    return undefined;
  }
}
