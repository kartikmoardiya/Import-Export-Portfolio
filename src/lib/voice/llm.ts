import "server-only";
import { buildUserMessage, VOICE_SYSTEM_PROMPT } from "@/lib/voice/prompt";
import { voicePlanSchema, type VoiceLang, type VoicePlan, type VoiceRequest } from "@/lib/voice/types";

// Talks to the AI provider. Everything is set with environment variables, so the
// provider or model can change without touching code:
//
//   VOICE_LLM_PROVIDER   "groq" (default) or "openai-compatible"
//   GROQ_API_KEY         key for Groq (https://console.groq.com/keys)
//   VOICE_LLM_MODEL      chat model, default openai/gpt-oss-120b
//   VOICE_STT_MODEL      speech-to-text model, default whisper-large-v3
//   VOICE_LLM_BASE_URL   API base URL; required for "openai-compatible"
//   VOICE_LLM_API_KEY    key for "openai-compatible" (overrides GROQ_API_KEY)
//
// Any provider with an OpenAI-style /chat/completions endpoint works with
// "openai-compatible". The key is only read here, on the server.

type Preset = { baseUrl: string; keyEnv: string; model: string; sttModel: string };

const PRESETS: Record<string, Preset> = {
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    keyEnv: "GROQ_API_KEY",
    model: "openai/gpt-oss-120b",
    sttModel: "whisper-large-v3",
  },
};

export type VoiceConfig = { provider: string; baseUrl: string; apiKey: string; model: string; sttModel: string };

export class VoiceError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

/** The provider settings, or null when no API key is configured. */
export function voiceConfig(env: NodeJS.ProcessEnv = process.env): VoiceConfig | null {
  const provider = (env.VOICE_LLM_PROVIDER || "groq").trim().toLowerCase();
  const preset = PRESETS[provider];
  const baseUrl = (env.VOICE_LLM_BASE_URL || preset?.baseUrl || "").trim().replace(/\/+$/, "");
  const apiKey = (env.VOICE_LLM_API_KEY || (preset ? env[preset.keyEnv] : "") || "").trim();
  const model = (env.VOICE_LLM_MODEL || preset?.model || "").trim();
  const sttModel = (env.VOICE_STT_MODEL || preset?.sttModel || "whisper-large-v3").trim();
  if (!baseUrl || !apiKey || !model) return null;
  return { provider, baseUrl, apiKey, model, sttModel };
}

function providerError(status: number): VoiceError {
  if (status === 401 || status === 403) return new VoiceError("The AI API key is wrong or not allowed. Check GROQ_API_KEY.", 502);
  if (status === 429) return new VoiceError("The AI service limit was reached. Wait a minute and try again.", 429);
  return new VoiceError(`The AI service answered with an error (${status}). Try again.`, 502);
}

/** Pull the first JSON object out of a reply, also when a model wraps it in ```json fences or text. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Validate the model's answer. Anything unusable becomes a polite "please repeat". */
export function parsePlan(raw: unknown, lang: VoiceLang): VoicePlan {
  const parsed = voicePlanSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const repeat = { gu: "માફ કરજો, સમજાયું નહીં. ફરી બોલશો?", hi: "माफ़ कीजिए, समझ नहीं आया। फिर से बोलेंगे?", en: "Sorry, I did not get that. Please say it again." };
  return { actions: [{ type: "say", say: repeat[lang] }], done: true };
}

/** Send one system + user message in JSON mode and return the parsed JSON (null when unusable). */
export async function chatJson(config: VoiceConfig, system: string, user: string, maxTokens = 1200): Promise<unknown> {
  const body: Record<string, unknown> = {
    model: config.model,
    temperature: 0,
    max_completion_tokens: maxTokens,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  // Reasoning models on Groq think before answering; little thinking is needed here and keeps it fast.
  if (config.provider === "groq" && config.model.startsWith("openai/gpt-oss")) body.reasoning_effort = "low";

  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new VoiceError("Could not reach the AI service. Check the internet connection and try again.");
  }
  if (!res.ok) {
    console.error("Voice LLM error", res.status, (await res.text().catch(() => "")).slice(0, 500));
    throw providerError(res.status);
  }
  const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string | null } }[] } | null;
  return extractJson(data?.choices?.[0]?.message?.content ?? "");
}

/** One round: send the page and the command, get back the actions to run. */
export async function decideActions(req: VoiceRequest, config: VoiceConfig): Promise<VoicePlan> {
  return parsePlan(await chatJson(config, VOICE_SYSTEM_PROMPT, buildUserMessage(req)), req.lang);
}

/** Speech to text with a Whisper model (used when the browser cannot recognise speech itself). */
export async function transcribe(audio: Blob, lang: VoiceLang, config: VoiceConfig): Promise<string> {
  const form = new FormData();
  // Safari records mp4, Firefox ogg, Chrome webm; Whisper reads the format from the file name.
  const ext = /mp4|m4a|aac/.test(audio.type) ? "mp4" : /ogg/.test(audio.type) ? "ogg" : "webm";
  form.append("file", audio, `speech.${ext}`);
  form.append("model", config.sttModel);
  form.append("language", lang);
  form.append("temperature", "0");
  form.append("response_format", "json");

  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new VoiceError("Could not reach the speech service. Check the internet connection and try again.");
  }
  if (!res.ok) {
    console.error("Voice STT error", res.status, (await res.text().catch(() => "")).slice(0, 500));
    throw providerError(res.status);
  }
  const data = (await res.json().catch(() => null)) as { text?: string } | null;
  return (data?.text ?? "").trim();
}
