import { requireAdminApi } from "@/lib/auth-guard";
import { takeVoiceSlot } from "@/lib/voice/limit";
import { transcribe, voiceConfig, VoiceError } from "@/lib/voice/llm";
import { VOICE_LANG_KEYS, type TranscribeApiResponse, type VoiceLang } from "@/lib/voice/types";

const MAX_BYTES = 5 * 1024 * 1024;

const json = (body: TranscribeApiResponse, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** POST multipart { audio, lang } -> { ok, text }. Admin only. Whisper speech-to-text. */
export async function POST(request: Request) {
  const { session, response } = await requireAdminApi();
  if (response) return response;

  const config = voiceConfig();
  if (!config) return json({ ok: false, error: "The voice assistant is not set up: add GROQ_API_KEY to the environment." }, 503);

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  const lang = form?.get("lang");
  if (!(audio instanceof Blob) || audio.size === 0 || typeof lang !== "string" || !VOICE_LANG_KEYS.includes(lang as VoiceLang)) {
    return json({ ok: false, error: "Invalid request." }, 400);
  }
  if (audio.size > MAX_BYTES) return json({ ok: false, error: "The recording is too long. Keep commands short." }, 413);

  try {
    if (!(await takeVoiceSlot(session.user.id))) {
      return json({ ok: false, error: "Today's voice command limit is used up. It resets at midnight." }, 429);
    }
    return json({ ok: true, text: await transcribe(audio, lang as VoiceLang, config) });
  } catch (error) {
    if (error instanceof VoiceError) return json({ ok: false, error: error.message }, error.status);
    console.error("Voice transcription failed", error);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
