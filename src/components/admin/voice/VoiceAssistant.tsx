"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  isNo,
  isStop,
  isYes,
  MAX_ROUNDS,
  VOICE_LANG_KEYS,
  VOICE_LANGS,
  type TranscribeApiResponse,
  type VoiceAction,
  type VoiceApiResponse,
  type VoiceLang,
} from "@/lib/voice/types";
import { runAction, waitForSettle } from "./execute";
import { scanPage, type PageScan } from "./scan";
import { browserSpeechSupported, record, recorderSupported, startMic, type Mic, type MicState, type Recording } from "./speech";

// The admin's voice assistant: a microphone button on every admin page.
// Speak a command; the page is scanned, the AI picks what to click or type,
// and our own code does it. The site's "are you sure?" dialogs need a spoken "yes".

type Engine = "browser" | "whisper";
type Settings = { lang: VoiceLang; engine: Engine; handsFree: boolean };
type Status = "idle" | "listening" | "recording" | "transcribing" | "thinking" | "acting" | "confirm";

const SETTINGS_KEY = "jd-voice-settings";
/** Set while hands-free listening is on, so it comes back on by itself after a full page reload. */
const LIVE_KEY = "jd-voice-live";
const HISTORY_SIZE = 4;

function loadSettings(): Settings {
  const fallback: Settings = { lang: "gu", engine: "browser", handsFree: false };
  if (typeof window === "undefined") return fallback;
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    const engine: Engine = saved.engine === "whisper" || !browserSpeechSupported() ? "whisper" : "browser";
    return {
      lang: saved.lang && VOICE_LANG_KEYS.includes(saved.lang) ? saved.lang : "gu",
      engine,
      handsFree: engine === "browser" && saved.handsFree === true,
    };
  } catch {
    return fallback;
  }
}

const STATUS_TEXT: Record<Status, string> = {
  idle: "માઇક દબાવીને બોલો",
  listening: "સાંભળું છું…",
  recording: "રેકોર્ડ કરું છું… પૂરું થાય એટલે ફરી દબાવો",
  transcribing: "લખાણ બનાવું છું…",
  thinking: "વિચારું છું…",
  acting: "કરું છું…",
  confirm: "\"હા\" કે \"ના\" બોલો",
};

const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "માઇકની મંજૂરી નથી. બ્રાઉઝરના address bar માં માઇક આઇકન દબાવીને Allow કરો.",
  "service-not-allowed": "માઇકની મંજૂરી નથી. બ્રાઉઝરના address bar માં માઇક આઇકન દબાવીને Allow કરો.",
  "audio-capture": "માઇક મળ્યું નહીં. માઇક જોડાયેલું છે તે તપાસો.",
  network: "બ્રાઉઝરની સ્પીચ સર્વિસ સુધી પહોંચાયું નહીં. ઇન્ટરનેટ તપાસો, અથવા Whisper પસંદ કરો.",
  "language-not-supported": "આ બ્રાઉઝર આ ભાષા ઓળખતું નથી. Whisper પસંદ કરો.",
};

type Pending = { text: string; round: number; actions: VoiceAction[]; scan: PageScan; done: string[]; planDone: boolean; runId: number };

async function post<T>(url: string, body: BodyInit, json: boolean): Promise<T | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { method: "POST", body, headers: json ? { "Content-Type": "application/json" } : undefined });
    if (res.status === 401) return { ok: false, error: "લોગિન પૂરું થઈ ગયું છે. ફરી login કરો." };
    return ((await res.json().catch(() => null)) as T | null) ?? { ok: false, error: `સર્વર એરર (${res.status})` };
  } catch {
    return { ok: false, error: "સર્વર સુધી પહોંચાયું નહીં. ઇન્ટરનેટ તપાસો." };
  }
}

export function VoiceAssistant() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [micState, setMicState] = useState<MicState>("off");

  const settingsRef = useRef(settings);
  const statusRef = useRef<Status>("idle");
  const micRef = useRef<Mic | null>(null);
  const recordingRef = useRef<Recording | null>(null);
  const runIdRef = useRef(0);
  const pendingRef = useRef<Pending | null>(null);
  const historyRef = useRef<string[]>([]);
  const handleRef = useRef<(text: string) => void>(() => {});

  const setStatusBoth = (s: Status) => {
    statusRef.current = s;
    setStatus(s);
  };

  useEffect(() => {
    settingsRef.current = settings;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const restingStatus = (): Status => (micRef.current && settingsRef.current.handsFree ? "listening" : "idle");

  // ------------------------------------------------------------ running a command

  /** Run actions in order. Returns how the plan ended. */
  async function runActions(p: Pending): Promise<"next" | "paused" | "failed" | "cancelled"> {
    for (let i = 0; i < p.actions.length; i++) {
      if (runIdRef.current !== p.runId) return "cancelled";
      const action = p.actions[i];
      if (action.say) setReply(action.say);
      if ("id" in action) {
        const info = p.scan.elements.find((e) => e.id === action.id);
        if (info?.danger && action.type === "click") {
          pendingRef.current = { ...p, actions: p.actions.slice(i) };
          setReply(`"${info.label}" દબાવું? "હા" કે "ના" બોલો.`);
          setStatusBoth("confirm");
          return "paused";
        }
      }
      if (action.type === "say") continue;
      setStatusBoth("acting");
      const before = location.href;
      const result = await runAction(action, p.scan.byId, router);
      if (!result.ok) {
        setError(`થઈ શક્યું નહીં: ${result.error}`);
        return "failed";
      }
      p.done.push(result.did);
      if (result.pageMayChange) {
        await waitForSettle(before);
        if (location.href !== before) return "next"; // a new page: the old numbers are stale
      }
    }
    return "next";
  }

  /** Rounds of scan -> AI -> actions, until the AI says the command is done. */
  async function runRounds(text: string, firstRound: number, done: string[], runId: number) {
    for (let round = firstRound; round <= MAX_ROUNDS; round++) {
      if (runIdRef.current !== runId) return;
      setStatusBoth("thinking");
      const scan = scanPage();
      const res = await post<VoiceApiResponse>(
        "/api/admin/voice",
        JSON.stringify({
          transcript: text,
          lang: settingsRef.current.lang,
          round,
          page: scan.page,
          elements: scan.elements,
          history: [...historyRef.current, ...done.map((d) => `this command: ${d}`.slice(0, 300))].slice(-10),
        }),
        true,
      );
      if (runIdRef.current !== runId) return;
      if (!res.ok) {
        setError(res.error);
        break;
      }
      const outcome = await runActions({ text, round, actions: res.plan.actions, scan, done, planDone: res.plan.done, runId });
      if (outcome === "paused" || outcome === "cancelled") return;
      if (outcome === "failed" || res.plan.done) break;
    }
    finish(text, done, runId);
  }

  function finish(text: string, done: string[], runId: number) {
    if (runIdRef.current !== runId) return;
    historyRef.current = [...historyRef.current, `earlier command "${text}": ${done.join("; ") || "no action"}`.slice(0, 300)].slice(-HISTORY_SIZE);
    setStatusBoth(restingStatus());
  }

  async function confirmPending(yes: boolean) {
    const p = pendingRef.current;
    pendingRef.current = null;
    if (!p) return;
    if (!yes) {
      // Close the site's own "are you sure?" box too, if it is open.
      const cancel = Array.from(document.querySelectorAll<HTMLButtonElement>("[role=alertdialog] button")).find((b) => /^cancel$/i.test(b.innerText.trim()));
      cancel?.click();
      setReply("ઠીક છે, રદ કર્યું.");
      finish(p.text, p.done, p.runId);
      return;
    }
    // Run the confirmed click without asking again, then the rest of that plan.
    const [first, ...rest] = p.actions;
    setStatusBoth("acting");
    const before = location.href;
    const result = await runAction(first, p.scan.byId, router);
    if (!result.ok) {
      setError(`થઈ શક્યું નહીં: ${result.error}`);
      finish(p.text, p.done, p.runId);
      return;
    }
    p.done.push(result.did);
    await waitForSettle(before);
    const outcome = location.href === before && rest.length ? await runActions({ ...p, actions: rest }) : "next";
    if (outcome === "paused" || outcome === "cancelled") return;
    if (outcome === "failed" || p.planDone || p.round >= MAX_ROUNDS) finish(p.text, p.done, p.runId);
    else await runRounds(p.text, p.round + 1, p.done, p.runId);
  }

  function cancelRun(message = "") {
    runIdRef.current++;
    pendingRef.current = null;
    if (message) setReply(message);
    setStatusBoth(restingStatus());
  }

  /** Every finished sentence from the microphone comes here. */
  function handleText(text: string) {
    if (!text) return;
    setHeard(text);
    setInterim("");
    if (isStop(text)) {
      stopListening();
      cancelRun("બંધ કર્યું.");
      return;
    }
    if (statusRef.current === "confirm" && pendingRef.current) {
      if (isYes(text) || isNo(text)) {
        void confirmPending(isYes(text));
        return;
      }
      pendingRef.current = null; // something else was said: drop the question, treat it as a new command
    } else if (statusRef.current === "thinking" || statusRef.current === "acting") {
      setReply("હજી પહેલો કમાન્ડ ચાલે છે. એ પૂરો થાય પછી ફરી બોલો.");
      return;
    }
    setError("");
    setReply("");
    const runId = ++runIdRef.current;
    void runRounds(text, 1, [], runId);
  }

  useLayoutEffect(() => {
    handleRef.current = handleText;
  });

  // ------------------------------------------------------------ microphone

  function stopListening() {
    sessionStorage.removeItem(LIVE_KEY);
    const mic = micRef.current;
    micRef.current = null;
    mic?.stop();
    setMicState("off");
    recordingRef.current?.cancel();
    recordingRef.current = null;
    setInterim("");
  }

  function startBrowserListening() {
    const { lang, handsFree } = settingsRef.current;
    if (!window.isSecureContext) {
      setError("માઇક માટે સાઇટ https:// (અથવા localhost) પર ખોલો, નહીંતર બ્રાઉઝર દર વખતે મંજૂરી માગશે.");
    }
    const mic = startMic({
      lang: VOICE_LANGS[lang].bcp47,
      handsFree,
      onInterim: setInterim,
      onCommand: (t) => handleRef.current(t),
      onState: (state) => {
        setMicState(state);
        if (state === "off" && micRef.current === mic) {
          micRef.current = null;
          if (statusRef.current === "listening") setStatusBoth("idle");
        }
      },
      onError: (code) => {
        sessionStorage.removeItem(LIVE_KEY);
        setError(MIC_ERRORS[code] ?? `માઇક એરર: ${code}`);
      },
    });
    if (!mic) {
      setError("આ બ્રાઉઝર બોલેલું ઓળખી શકતું નથી. Chrome કે Edge વાપરો, અથવા Whisper પસંદ કરો.");
      return;
    }
    micRef.current = mic;
    if (handsFree) sessionStorage.setItem(LIVE_KEY, "1");
    if (statusRef.current === "idle") setStatusBoth("listening");
  }

  async function toggleWhisperRecording() {
    if (recordingRef.current) {
      const rec = recordingRef.current;
      recordingRef.current = null;
      setStatusBoth("transcribing");
      const audio = await rec.stop();
      if (!audio) {
        setStatusBoth("idle");
        return;
      }
      const form = new FormData();
      form.append("audio", audio, "speech.webm");
      form.append("lang", settingsRef.current.lang);
      const res = await post<TranscribeApiResponse>("/api/admin/voice/transcribe", form, false);
      if (!res.ok) {
        setError(res.error);
        setStatusBoth("idle");
        return;
      }
      setStatusBoth("idle");
      if (res.text) handleRef.current(res.text);
      else setReply("કંઈ સંભળાયું નહીં. ફરી બોલો.");
      return;
    }
    if (!recorderSupported()) {
      setError("આ બ્રાઉઝરમાં માઇક રેકોર્ડિંગ ચાલતું નથી.");
      return;
    }
    try {
      recordingRef.current = await record();
      setError("");
      setStatusBoth("recording");
    } catch {
      setError(MIC_ERRORS["not-allowed"]);
    }
  }

  function onMicPress() {
    setOpen(true);
    const s = statusRef.current;
    if (s === "thinking" || s === "acting" || s === "transcribing") {
      cancelRun("રોક્યું.");
      return;
    }
    if (settingsRef.current.engine === "whisper") {
      void toggleWhisperRecording();
      return;
    }
    if (micRef.current) {
      stopListening();
      if (s === "listening") setStatusBoth("idle");
      return;
    }
    setError("");
    startBrowserListening();
  }

  function changeSettings(patch: Partial<Settings>) {
    stopListening();
    cancelRun();
    setStatusBoth("idle");
    setSettings((s) => {
      const next = { ...s, ...patch };
      if (next.engine === "whisper") next.handsFree = false;
      return next;
    });
  }

  // Hands-free was on before a full page reload (a plain link, the browser's reload button):
  // start again by itself. Browsers allow this once the microphone is allowed for the site;
  // if they ask again, the admin sees the message and presses the mic once.
  useEffect(() => {
    const { engine, handsFree } = settingsRef.current;
    if (sessionStorage.getItem(LIVE_KEY) !== "1" || engine !== "browser" || !handsFree) return;
    const timer = setTimeout(() => {
      if (!micRef.current) startBrowserListening();
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop the microphone when the admin panel is left (hands-free comes back on return).
  useEffect(() => () => {
    micRef.current?.stop();
    recordingRef.current?.cancel();
  }, []);

  const live = micState !== "off" || status === "recording";
  const busy = status === "thinking" || status === "acting" || status === "transcribing";

  return (
    <div data-voice-ignore className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 print:hidden">
      {open ? (
        <div className="w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-stone-200 bg-white p-4 text-sm shadow-xl" role="region" aria-label="Voice assistant">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="font-semibold text-stone-900">અવાજથી ચલાવો</p>
            <button type="button" className="text-stone-500 hover:text-stone-800" onClick={() => setOpen(false)} aria-label="Close voice panel">
              ✕
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-stone-600">
              ભાષા
              <select
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900"
                value={settings.lang}
                onChange={(e) => changeSettings({ lang: e.target.value as VoiceLang })}
              >
                {VOICE_LANG_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {VOICE_LANGS[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-stone-600">
              સાંભળનાર
              <select
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900"
                value={settings.engine}
                onChange={(e) => changeSettings({ engine: e.target.value as Engine })}
              >
                <option value="browser" disabled={!browserSpeechSupported()}>
                  બ્રાઉઝર (મફત)
                </option>
                <option value="whisper">Groq Whisper</option>
              </select>
            </label>
          </div>

          {settings.engine === "browser" ? (
            <label className="mb-3 flex items-center gap-2 text-stone-700">
              <input type="checkbox" checked={settings.handsFree} onChange={(e) => changeSettings({ handsFree: e.target.checked })} />
              હેન્ડ્સ-ફ્રી: સતત સાંભળે (&quot;બંધ કર&quot; બોલો એટલે અટકે)
            </label>
          ) : null}

          <p className={`text-xs ${live ? "text-red-600" : "text-stone-500"}`} aria-live="polite">
            {STATUS_TEXT[status]}
            {micState === "starting" ? " · માઇક શરૂ થાય છે…" : micState === "on" && status !== "listening" ? " · માઇક ચાલુ છે" : ""}
          </p>
          {heard || interim ? (
            <p className="mt-2 rounded bg-stone-100 px-2 py-1.5 text-stone-800">
              <span className="text-stone-500">તમે: </span>
              {interim || heard}
            </p>
          ) : null}
          {reply ? (
            <p className="mt-2 rounded bg-amber-50 px-2 py-1.5 text-stone-900" aria-live="polite">
              {reply}
            </p>
          ) : null}
          {error ? (
            <p className="mt-2 rounded bg-red-50 px-2 py-1.5 text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          {status === "confirm" ? (
            <div className="mt-3 flex gap-2">
              <button type="button" className="flex-1 rounded-md bg-red-600 px-3 py-2 font-medium text-white hover:bg-red-700" onClick={() => void confirmPending(true)}>
                હા
              </button>
              <button type="button" className="flex-1 rounded-md border border-stone-300 px-3 py-2 font-medium text-stone-800 hover:bg-stone-100" onClick={() => void confirmPending(false)}>
                ના
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={onMicPress}
        aria-label={live ? "Stop listening" : busy ? "Cancel voice command" : "Start voice command"}
        aria-pressed={live}
        className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition-colors focus:outline-none focus:ring-4 focus:ring-amber-300 ${
          live ? `${micState === "on" || status === "recording" ? "animate-pulse" : ""} bg-red-600 hover:bg-red-700` : busy ? "bg-stone-700" : "bg-amber-600 hover:bg-amber-700"
        }`}
      >
        {busy ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
        ) : (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
          </svg>
        )}
      </button>
    </div>
  );
}
