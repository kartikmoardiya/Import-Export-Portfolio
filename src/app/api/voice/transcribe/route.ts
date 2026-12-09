import { transcribe, VoiceError } from "@/lib/voice/llm";
import { takePublicVoiceSlot } from "@/lib/voice/limit";
import type { NavTranscribeResponse } from "@/lib/voice/public";
import { publicVoiceConfig, publicVoiceEnabled } from "@/lib/voice/public-ai";
import { clientIp, fromOwnSite, noStore } from "@/lib/voice/public-request";
import { VOICE_LANG_KEYS, type VoiceLang } from "@/lib/voice/types";

/** A short command is a few seconds; 1 MB is far more than enough. */
const MAX_BYTES = 1024 * 1024;

const json = (body: NavTranscribeResponse, status = 200) => Response.json(body, { status, headers: noStore });

/**
 * POST multipart { audio, lang } -> { ok, text }. Public: Whisper speech-to-text
 * for browsers without their own speech recognition (Firefox, some in-app browsers).
 * The audio is passed on and not stored.
 */
export async function POST(request: Request) {
  if (!fromOwnSite(request)) return json({ ok: false, error: "invalid" }, 403);
  const config = publicVoiceConfig();
  if (!publicVoiceEnabled() || !config) return json({ ok: false, error: "off" }, 503);

  const size = Number(request.headers.get("content-length") ?? 0);
  if (size > MAX_BYTES + 64 * 1024) return json({ ok: false, error: "invalid" }, 413);
  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  const lang = form?.get("lang");
  if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_BYTES || typeof lang !== "string" || !VOICE_LANG_KEYS.includes(lang as VoiceLang)) {
    return json({ ok: false, error: "invalid" }, 400);
  }

  try {
    if (!(await takePublicVoiceSlot(clientIp(request), "stt"))) return json({ ok: false, error: "limit" }, 429);
    const text = (await transcribe(audio, lang as VoiceLang, config)).slice(0, 200);
    return json({ ok: true, text });
  } catch (error) {
    if (error instanceof VoiceError && error.status === 429) return json({ ok: false, error: "limit" }, 429);
    console.error("Public voice transcription failed", error);
    return json({ ok: false, error: "failed" }, 502);
  }
}
