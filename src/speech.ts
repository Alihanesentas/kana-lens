import { action, element } from "./dom";

export type Speak = (text: string) => void;

// Asks to download a Japanese voice; a phone may come without one.
export function voiceNotice(install: () => Promise<void>): () => void {
  let shown: HTMLElement | undefined;
  return () => {
    if (shown?.isConnected) return;
    const notice = element("div", "", "notice");
    notice.setAttribute("role", "status");
    const close = () => notice.remove();
    notice.append(
      element("p", "This phone has no Japanese voice yet. It can be downloaded once, then works offline."),
      action("Download voice", () => {
        close();
        install().catch(console.error);
      }, "primary"),
      action("Not now", close),
    );
    document.body.append(notice);
    shown = notice;
  };
}

// The browser's own Japanese voice; undefined where there is none, such as the Android WebView.
export function deviceSpeech(): Speak | undefined {
  if (typeof speechSynthesis === "undefined") return undefined;
  return (text) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = 0.9;
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").startsWith("ja"));
    // The plain voices sound more natural than the novelty ones listed first on a Mac.
    const voice = voices.find((v) => /Kyoko|O-ren|Google/.test(v.name)) ?? voices[0];
    if (voice) utterance.voice = voice;
    // A new word cuts off the one still being read.
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  };
}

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

type Voicevox = { url: string; speaker: number; player: Player; fetch?: typeof fetch; fallback?: Speak };

// VOICEVOX runs on the computer and makes far more natural Japanese speech than the system voice.
export function voicevoxSpeech({ url, speaker, player, fetch = globalThis.fetch, fallback }: Voicevox): Speak {
  const sounds = new Map<string, Promise<Blob>>();
  let latest = 0;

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

  return (text) => {
    const request = ++latest;
    player.stop();
    let sound = sounds.get(text);
    if (!sound) {
      sound = synthesize(text);
      sounds.set(text, sound);
      // A failed sound is asked for again next time.
      sound.catch(() => sounds.delete(text));
    }
    sound.then(
      (audio) => request === latest && player.play(audio),
      (error) => {
        console.error(error);
        if (request === latest) fallback?.(text);
      },
    );
  };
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
