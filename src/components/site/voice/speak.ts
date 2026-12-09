// Speaking back to the visitor. First choice: the browser's own voice (free,
// works offline once loaded). When the device has no voice for the language,
// a pre-recorded clip of the same line is played instead, if there is one.

import { VOICE_CLIPS } from "@/lib/voice/clips";
import type { LineKey } from "@/lib/voice/public";
import { VOICE_LANGS, type VoiceLang } from "@/lib/voice/types";

let audio: HTMLAudioElement | null = null;

function voiceFor(lang: VoiceLang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const want = VOICE_LANGS[lang].bcp47.toLowerCase(); // e.g. gu-in
  const voices = window.speechSynthesis.getVoices();
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
  return (
    voices.find((v) => norm(v) === want) ??
    voices.find((v) => norm(v).startsWith(`${lang}-`) || norm(v) === lang) ??
    null
  );
}

/** Voices load late in some browsers; call once early so they are ready on first use. */
export function warmUpVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.getVoices();
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  audio?.pause();
  audio = null;
}

export type Spoken = { how: "voice" | "clip" | "none"; done: Promise<void> };

/**
 * Say a line. `done` resolves when it has finished (or after a safety timeout),
 * so the microphone can wait and not hear the site's own voice.
 */
export function speak(text: string, lang: VoiceLang, line: LineKey): Spoken {
  stopSpeaking();
  const limit = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const voice = voiceFor(lang);
  if (voice) {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1;
    const ended = new Promise<void>((r) => {
      u.onend = () => r();
      u.onerror = () => r();
    });
    window.speechSynthesis.speak(u);
    return { how: "voice", done: Promise.race([ended, limit(500 + text.length * 120)]) };
  }
  if (VOICE_CLIPS[lang]?.includes(line)) {
    const a = new Audio(`/voice/${lang}/${line}.mp3`);
    audio = a;
    const ended = new Promise<void>((r) => {
      a.onended = () => r();
      a.onerror = () => r();
    });
    a.play().catch(() => {});
    return { how: "clip", done: Promise.race([ended, limit(10_000)]) };
  }
  return { how: "none", done: Promise.resolve() };
}
