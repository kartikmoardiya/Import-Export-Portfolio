// Microphone helpers: the browser's own speech recognition (free, live text)
// and a plain recorder for the Whisper route when the browser has none.
//
// Browser speech recognition is fragile in practice:
// - it splits one long sentence into several "final" pieces at every pause;
// - it ends by itself after silence, after about a minute, on a network hiccup,
//   or when the tab is hidden;
// - sometimes it stays "on" but stops delivering anything at all.
// The Mic below hides all of that: it joins the pieces into one command after a
// short silence, restarts itself, and recycles a session that has gone quiet.

type RecognitionResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const browserSpeechSupported = () => recognitionCtor() !== null;
export const recorderSupported = () =>
  typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

/** Errors after which trying again cannot help. */
const FATAL = new Set(["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported", "bad-grammar"]);

/** "starting" = asked the browser, no audio yet; "on" = audio is coming in. */
export type MicState = "off" | "starting" | "on";

export type MicOptions = {
  lang: string;
  /** true = keep listening until stop(); false = one command, then off. */
  handsFree: boolean;
  /** A whole command: all pieces heard until a pause of `pauseMs`. */
  onCommand: (text: string) => void;
  /** What is being heard right now, for the screen. */
  onInterim: (text: string) => void;
  onState: (state: MicState) => void;
  /** Only errors the admin must act on (permission, no microphone, language). */
  onError: (code: string) => void;
  /** Silence that ends a command. Long enough for a breath in a long sentence. */
  pauseMs?: number;
  /** One-command mode: give up when nothing is said for this long. */
  idleMs?: number;
  /** Hands-free: recycle a session that delivered nothing for this long. */
  staleMs?: number;
};

export type Mic = { stop: () => void };

export function startMic(opts: MicOptions): Mic | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const pauseMs = opts.pauseMs ?? 1600;
  const idleMs = opts.idleMs ?? 10_000;
  const staleMs = opts.staleMs ?? 20_000;

  let stopped = false;
  let rec: Recognition | null = null;
  let heard: string[] = []; // final pieces of the command being spoken
  let interim = "";
  let lastEvent = Date.now();
  let quickFails = 0;
  let sessionStart = 0;
  let pauseTimer: ReturnType<typeof setTimeout> | undefined;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;

  const setInterimText = () => opts.onInterim([...heard, interim].join(" ").trim());

  const flush = () => {
    clearTimeout(pauseTimer);
    const text = [...heard, interim].join(" ").replace(/\s+/g, " ").trim();
    heard = [];
    interim = "";
    opts.onInterim("");
    if (text) {
      opts.onCommand(text);
      if (!opts.handsFree) stop();
    }
  };

  const schedulePause = () => {
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(flush, pauseMs);
  };

  const begin = () => {
    if (stopped) return;
    const r = new Ctor();
    rec = r;
    r.lang = opts.lang;
    r.continuous = true; // one session holds a whole long sentence, pauses included
    r.interimResults = true;
    r.maxAlternatives = 1;
    sessionStart = Date.now();
    lastEvent = Date.now();
    opts.onState("starting");

    r.onstart = () => (lastEvent = Date.now());
    r.onaudiostart = () => {
      lastEvent = Date.now();
      opts.onState("on");
    };
    r.onspeechstart = () => (lastEvent = Date.now());
    r.onresult = (e) => {
      if (rec !== r) return;
      lastEvent = Date.now();
      quickFails = 0;
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i];
        if (piece.isFinal) heard.push(piece[0].transcript.trim());
        else live += piece[0].transcript;
      }
      interim = live.trim();
      setInterimText();
      schedulePause();
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      if (FATAL.has(e.error)) {
        stop();
        opts.onError(e.error);
      }
      // no-speech, aborted, network: onend follows and we start again.
    };
    r.onend = () => {
      if (rec !== r) return;
      rec = null;
      if (stopped) return;
      // Whatever was heard before the browser ended the session still counts.
      if (interim) {
        heard.push(interim);
        interim = "";
      }
      if (heard.length) schedulePause();
      // Restart at once; back off only when sessions die immediately again and again.
      quickFails = Date.now() - sessionStart < 1500 ? quickFails + 1 : 0;
      if (quickFails >= 6) {
        stop();
        opts.onError("network");
        return;
      }
      opts.onState("starting");
      restartTimer = setTimeout(begin, Math.min(150 * 2 ** quickFails, 3000));
    };

    try {
      r.start();
    } catch {
      // Still busy ending the previous session: try again shortly.
      rec = null;
      restartTimer = setTimeout(begin, 300);
    }
  };

  // Watchdog: a session can go silent without ending. Recycle it, but never mid-sentence.
  const watchdog = setInterval(() => {
    if (stopped || !rec) return;
    const quiet = Date.now() - lastEvent;
    if (!opts.handsFree && quiet > idleMs && !heard.length && !interim) {
      stop();
      return;
    }
    if (opts.handsFree && quiet > staleMs && !heard.length && !interim) {
      const old = rec;
      rec = null;
      old.onend = null;
      old.abort();
      begin();
    }
  }, 1000);

  // Browsers stop listening in a hidden tab; start again when it is back.
  const onVisible = () => {
    if (document.visibilityState === "visible" && !stopped && !rec) {
      clearTimeout(restartTimer);
      begin();
    }
  };
  document.addEventListener("visibilitychange", onVisible);

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(pauseTimer);
    clearTimeout(restartTimer);
    clearInterval(watchdog);
    document.removeEventListener("visibilitychange", onVisible);
    const r = rec;
    rec = null;
    if (r) {
      r.onend = null;
      r.abort();
    }
    opts.onInterim("");
    opts.onState("off");
  }

  begin();
  return { stop };
}

export type Recording = { stop: () => Promise<Blob | null>; cancel: () => void };

/** Record from the microphone until stop() (or maxMs). Resolves with the audio. */
export async function record(maxMs = 30_000): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob | null>((resolve) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(chunks.length ? new Blob(chunks, { type: recorder.mimeType || "audio/webm" }) : null);
    };
  });
  recorder.start();
  const timer = setTimeout(() => recorder.state === "recording" && recorder.stop(), maxMs);
  return {
    stop: () => {
      clearTimeout(timer);
      if (recorder.state === "recording") recorder.stop();
      return done;
    },
    cancel: () => {
      clearTimeout(timer);
      chunks.length = 0;
      if (recorder.state === "recording") recorder.stop();
    },
  };
}
