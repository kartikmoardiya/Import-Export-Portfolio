"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { browserSpeechSupported, record, recorderSupported, startMic, type Mic, type MicState, type Recording } from "@/components/admin/voice/speech";
import {
  lineText,
  matchLocally,
  navActionSchema,
  resolveNav,
  type LineKey,
  type NavAction,
  type NavApiResponse,
  type NavTranscribeResponse,
  type VoiceCatalog,
} from "@/lib/voice/public";
import { VOICE_LANG_KEYS, VOICE_LANGS, type VoiceLang } from "@/lib/voice/types";
import { useEnquiry } from "../enquiry/EnquiryProvider";
import { speak, stopSpeaking, warmUpVoices } from "./speak";

// The public website's voice helper: a microphone button at the bottom left.
// The visitor says (or types) where to go; it opens that page, category or
// product, the price-enquiry form, or scrolls. Navigation only: see
// src/lib/voice/public.ts for the complete list of what it can do.

const UI: Record<string, Record<VoiceLang, string>> = {
  title: { gu: "બોલીને પેજ ખોલો", hi: "बोलकर पेज खोलें", en: "Go anywhere by voice" },
  open: { gu: "વોઇસ નેવિગેશન", hi: "वॉइस नेविगेशन", en: "Voice navigation" },
  close: { gu: "બંધ કરો", hi: "बंद करें", en: "Close" },
  listening: { gu: "સાંભળું છું…", hi: "सुन रहा है…", en: "Listening…" },
  recording: { gu: "બોલો, પછી ફરી દબાવો", hi: "बोलिए, फिर दोबारा दबाइए", en: "Speak, then tap again" },
  working: { gu: "શોધું છું…", hi: "ढूँढ रहा है…", en: "Finding it…" },
  you: { gu: "તમે કહ્યું", hi: "आपने कहा", en: "You said" },
  type: { gu: "અથવા અહીં લખો", hi: "या यहाँ लिखें", en: "Or type here" },
  go: { gu: "જાઓ", hi: "जाएँ", en: "Go" },
  speak: { gu: "બોલો", hi: "बोलें", en: "Speak" },
  stop: { gu: "રોકો", hi: "रोकें", en: "Stop" },
  mute: { gu: "અવાજ બંધ", hi: "आवाज़ बंद", en: "Mute" },
  unmute: { gu: "અવાજ ચાલુ", hi: "आवाज़ चालू", en: "Unmute" },
  privacy: {
    gu: "માઇક દબાવો ત્યારે જ સાંભળે છે. તમારો અવાજ ફક્ત લખાણમાં ફેરવવા માટે Google અથવા અમારા AI સર્વિસને જાય છે. અમે કંઈ સાચવતા નથી.",
    hi: "माइक दबाने पर ही सुनता है। आपकी आवाज़ सिर्फ़ लिखाई में बदलने के लिए Google या हमारी AI सर्विस को जाती है। हम कुछ सेव नहीं करते।",
    en: "It listens only after you tap the mic. Your voice goes to Google or our AI service just to turn it into text. We store nothing.",
  },
  agree: { gu: "સમજાઈ ગયું, શરૂ કરો", hi: "ठीक है, शुरू करें", en: "Got it, start" },
  blocked: {
    gu: "માઇકની પરવાનગી બંધ છે. નીચે લખીને પણ ચાલશે.",
    hi: "माइक की अनुमति बंद है। नीचे लिखकर भी चलेगा।",
    en: "Microphone permission is blocked. You can type below instead.",
  },
  noMic: { gu: "આ બ્રાઉઝરમાં માઇક ચાલતું નથી, નીચે લખો.", hi: "इस ब्राउज़र में माइक नहीं चलता, नीचे लिखिए।", en: "Voice does not work in this browser. Please type below." },
};

const CONSENT_KEY = "jd-voice-consent";
const LANG_KEY = "jd-voice-lang";
const MUTE_KEY = "jd-voice-muted";
const RECORD_MS = 8000;

type Status = "idle" | "listening" | "recording" | "working";

function initialLang(): VoiceLang {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved && VOICE_LANG_KEYS.includes(saved as VoiceLang)) return saved as VoiceLang;
  const nav = navigator.language.toLowerCase();
  return nav.startsWith("gu") ? "gu" : nav.startsWith("hi") ? "hi" : "en";
}

export function VoiceNav({ catalog, ai }: { catalog: VoiceCatalog; ai: boolean }) {
  const router = useRouter();
  const { openQuote, pageProduct } = useEnquiry();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<VoiceLang>("en");
  const [muted, setMuted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [micState, setMicState] = useState<MicState>("off");
  const [interim, setInterim] = useState("");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState("");
  const [typed, setTyped] = useState("");
  const [canListen, setCanListen] = useState<"speech" | "record" | "none">("none");

  const mic = useRef<Mic | null>(null);
  const rec = useRef<Recording | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const t = (key: keyof typeof UI) => UI[key][lang];

  useEffect(() => {
    // Browser-only settings, read once after the first render (they differ per visitor).
    /* eslint-disable react-hooks/set-state-in-effect */
    setLang(initialLang());
    setMuted(localStorage.getItem(MUTE_KEY) === "1");
    setConsent(localStorage.getItem(CONSENT_KEY) === "1");
    setCanListen(browserSpeechSupported() ? "speech" : recorderSupported() && ai ? "record" : "none");
    /* eslint-enable react-hooks/set-state-in-effect */
    warmUpVoices();
  }, [ai]);

  const stopListening = useCallback(() => {
    mic.current?.stop();
    mic.current = null;
    rec.current?.cancel();
    rec.current = null;
    setInterim("");
    setStatus((s) => (s === "working" ? s : "idle"));
  }, []);

  const close = useCallback(() => {
    clearTimeout(closeTimer.current);
    stopListening();
    setOpen(false);
  }, [stopListening]);

  useEffect(() => () => {
    clearTimeout(closeTimer.current);
    mic.current?.stop();
    rec.current?.cancel();
    stopSpeaking();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const say = useCallback(
    (line: LineKey, name = "") => {
      const text = lineText(line, lang, name);
      setReply(text);
      if (!muted) speak(text, lang, line);
    },
    [lang, muted],
  );

  const run = useCallback(
    (action: NavAction) => {
      const step = resolveNav(action, catalog, lang);
      say(step.line, step.name);
      const done = () => {
        clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setOpen(false), 1400);
      };
      switch (step.kind) {
        case "go": {
          const [path, hash] = step.href.split("#");
          if (hash && path === window.location.pathname) document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
          else router.push(step.href);
          done();
          break;
        }
        case "quote": {
          const form = document.getElementById("enquiry");
          if (form) form.scrollIntoView({ behavior: "smooth", block: "start" });
          else openQuote();
          setOpen(false);
          break;
        }
        case "scroll": {
          const h = window.innerHeight * 0.8;
          if (step.direction === "top") window.scrollTo({ top: 0, behavior: "smooth" });
          else if (step.direction === "bottom") window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
          else window.scrollBy({ top: step.direction === "down" ? h : -h, behavior: "smooth" });
          break;
        }
        case "back":
          router.back();
          done();
          break;
        case "none":
          break;
      }
    },
    [catalog, lang, openQuote, router, say],
  );

  const handleCommand = useCallback(
    async (text: string) => {
      const command = text.trim().slice(0, 200);
      if (!command) return;
      setHeard(command);
      setNotice("");
      const local = matchLocally(command, catalog);
      if (local) return run(local);
      if (!ai) return say("unclear");
      setStatus("working");
      try {
        const res = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: command, lang }),
        });
        const data = (await res.json().catch(() => null)) as NavApiResponse | null;
        const action = data?.ok ? navActionSchema.safeParse(data.action) : null;
        if (action?.success) run(action.data);
        else if (data?.ok) say("unclear");
        else say(data?.error === "limit" || data?.error === "off" ? "busy" : "unclear");
      } catch {
        say("busy");
      } finally {
        setStatus("idle");
      }
    },
    [ai, catalog, lang, run, say],
  );

  const sendRecording = useCallback(
    async (r: Recording) => {
      setStatus("working");
      const blob = await r.stop();
      if (!blob) return setStatus("idle");
      const form = new FormData();
      form.append("audio", blob);
      form.append("lang", lang);
      try {
        const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
        const data = (await res.json().catch(() => null)) as NavTranscribeResponse | null;
        setStatus("idle");
        if (data?.ok && data.text) await handleCommand(data.text);
        else say(data && !data.ok && (data.error === "limit" || data.error === "off") ? "busy" : "unclear");
      } catch {
        setStatus("idle");
        say("busy");
      }
    },
    [handleCommand, lang, say],
  );

  const listen = useCallback(async () => {
    stopSpeaking();
    setNotice("");
    setReply("");
    if (canListen === "speech") {
      mic.current?.stop();
      setStatus("listening");
      mic.current = startMic({
        lang: VOICE_LANGS[lang].bcp47,
        handsFree: false,
        pauseMs: 1200,
        idleMs: 8000,
        onCommand: (text) => void handleCommand(text),
        onInterim: setInterim,
        onState: (s) => {
          setMicState(s);
          if (s === "off") {
            mic.current = null;
            setStatus((x) => (x === "listening" ? "idle" : x));
          }
        },
        onError: (code) => setNotice(code === "not-allowed" || code === "service-not-allowed" ? t("blocked") : t("noMic")),
      });
      if (!mic.current) setStatus("idle");
      return;
    }
    if (canListen === "record") {
      if (rec.current) {
        const r = rec.current;
        rec.current = null;
        return sendRecording(r);
      }
      try {
        const r = await record(RECORD_MS);
        rec.current = r;
        setStatus("recording");
        // Stops by itself after RECORD_MS; send what was recorded.
        setTimeout(() => {
          if (rec.current === r) {
            rec.current = null;
            void sendRecording(r);
          }
        }, RECORD_MS + 100);
      } catch {
        setStatus("idle");
        setNotice(t("blocked"));
      }
      return;
    }
    setNotice(t("noMic"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canListen, handleCommand, lang, sendRecording]);

  const toggleOpen = () => {
    if (open) return close();
    clearTimeout(closeTimer.current);
    setOpen(true);
    setHeard("");
    setReply("");
    setNotice("");
    if (consent && canListen !== "none") void listen();
  };

  const agree = () => {
    localStorage.setItem(CONSENT_KEY, "1");
    setConsent(true);
    if (canListen !== "none") void listen();
  };

  const chooseLang = (l: VoiceLang) => {
    stopListening();
    setLang(l);
    localStorage.setItem(LANG_KEY, l);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    if (next) stopSpeaking();
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    const text = typed;
    setTyped("");
    stopListening();
    void handleCommand(text);
  };

  const busy = status !== "idle";
  const live = status === "listening" || status === "recording";
  const bottom = pageProduct ? "bottom-24 md:bottom-5" : "bottom-5";

  return (
    <>
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-controls="voice-nav-panel"
        aria-label={t("open")}
        title={t("open")}
        className={`fixed left-5 z-40 grid size-14 place-items-center rounded-full text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] transition-transform hover:scale-105 ${bottom} ${live ? "bg-redonion" : "bg-plum"}`}
      >
        {live && <span className="absolute inset-0 animate-ping rounded-full bg-redonion/40" aria-hidden />}
        <MicIcon className="relative size-6" />
      </button>

      {open && (
        <div
          id="voice-nav-panel"
          role="dialog"
          aria-label={t("title")}
          className={`fixed left-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-hairline bg-paper p-4 text-ink shadow-[0_24px_48px_-16px_rgba(30,20,36,0.45)] ${pageProduct ? "bottom-44 md:bottom-24" : "bottom-24"}`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-bold text-plum">{t("title")}</p>
            <button type="button" onClick={close} className="-m-1 rounded-full p-1 text-dusk hover:text-ink" aria-label={t("close")}>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="mt-3 flex items-center gap-1.5" role="group" aria-label="Language">
            {VOICE_LANG_KEYS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => chooseLang(l)}
                aria-pressed={lang === l}
                className={`rounded-full border px-3 py-1 text-sm ${lang === l ? "border-plum bg-plum text-white" : "border-hairline text-dusk hover:border-plum"}`}
              >
                {VOICE_LANGS[l].label}
              </button>
            ))}
            <button type="button" onClick={toggleMute} aria-pressed={muted} className="ml-auto rounded-full px-2 py-1 text-sm text-dusk hover:text-ink" title={muted ? t("unmute") : t("mute")}>
              <SpeakerIcon muted={muted} />
              <span className="sr-only">{muted ? t("unmute") : t("mute")}</span>
            </button>
          </div>

          {!consent && canListen !== "none" ? (
            <div className="mt-3 rounded-xl bg-skin/60 p-3 text-sm text-dusk">
              <p>{t("privacy")}</p>
              <button type="button" onClick={agree} className="mt-3 rounded-full bg-saffron px-4 py-2 font-bold text-ink">
                {t("agree")}
              </button>
            </div>
          ) : (
            <div className="mt-3 min-h-16 text-sm" aria-live="polite">
              {status === "listening" && <p className="font-semibold text-redonion">{micState === "on" ? t("listening") : "…"}</p>}
              {status === "recording" && <p className="font-semibold text-redonion">{t("recording")}</p>}
              {status === "working" && <p className="text-dusk">{t("working")}</p>}
              {interim && <p className="mt-1 italic text-dusk">{interim}</p>}
              {heard && !interim && (
                <p className="mt-1 text-dusk">
                  {t("you")}: <span className="text-ink">“{heard}”</span>
                </p>
              )}
              {reply && <p className="mt-2 font-semibold text-plum">{reply}</p>}
              {!heard && !reply && status === "idle" && <p className="text-dusk">{lineText("hello", lang)}</p>}
              {notice && <p className="mt-2 text-redonion">{notice}</p>}
            </div>
          )}

          <form onSubmit={submitTyped} className="mt-3 flex items-center gap-2">
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={200}
              placeholder={t("type")}
              aria-label={t("type")}
              className="min-w-0 flex-1 rounded-full border border-hairline bg-cream px-3 py-2 text-sm outline-none focus:border-plum"
            />
            <button type="submit" disabled={!typed.trim() || status === "working"} className="rounded-full bg-plum px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
              {t("go")}
            </button>
            {canListen !== "none" && consent && (
              <button
                type="button"
                onClick={() => (live && canListen === "speech" ? stopListening() : void listen())}
                disabled={status === "working"}
                aria-label={live ? t("stop") : t("speak")}
                title={live ? t("stop") : t("speak")}
                className={`grid size-9 shrink-0 place-items-center rounded-full text-white disabled:opacity-50 ${live ? "bg-redonion" : "bg-saffron text-ink"}`}
              >
                <MicIcon className="size-4" />
              </button>
            )}
          </form>
          {busy && <span className="sr-only">{t("working")}</span>}
        </div>
      )}
    </>
  );
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
    </svg>
  );
}
