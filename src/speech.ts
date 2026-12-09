export type Speak = (text: string) => void;

export type Player = { play: (audio: Blob) => void; stop: () => void };

export function audioPlayer(): Player {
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
      audio.play().catch(console.error);
    },
  };
}

export type Synthesize = (text: string) => Promise<Blob>;

// Plays the sound of the text last asked for. The sounds of recent texts are kept, so a word
// heard again plays at once; `keep` bounds them, so a long session does not fill the memory.
export function rememberedSpeech(synthesize: Synthesize, player: Player, failed: (text: string, error: unknown) => void, keep = 100): Speak {
  const sounds = new Map<string, Promise<Blob>>();
  let latest = 0;
  return (text) => {
    const request = ++latest;
    player.stop();
    let sound = sounds.get(text);
    // Put back at the end, as the newest.
    sounds.delete(text);
    if (!sound) {
      const made = (sound = synthesize(text));
      // A failed sound is made again next time.
      made.catch(() => sounds.get(text) === made && sounds.delete(text));
    }
    sounds.set(text, sound);
    if (sounds.size > keep) sounds.delete(sounds.keys().next().value!);
    sound.then(
      (audio) => request === latest && player.play(audio),
      (error) => {
        console.error(error);
        if (request === latest) failed(text, error);
      },
    );
  };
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
