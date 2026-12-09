import { requireAdminApi } from "@/lib/auth-guard";
import { takeVoiceSlot } from "@/lib/voice/limit";
import { decideActions, voiceConfig, VoiceError } from "@/lib/voice/llm";
import { voiceRequestSchema, type VoiceApiResponse } from "@/lib/voice/types";

const json = (body: VoiceApiResponse, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST { transcript, lang, round, page, elements, history } -> { ok, plan }.
 * Admin only. The browser sends what the admin said and the list of clickable
 * things on the page; the AI answers with actions the browser then runs.
 */
export async function POST(request: Request) {
  const { session, response } = await requireAdminApi();
  if (response) return response;

  const config = voiceConfig();
  if (!config) return json({ ok: false, error: "The voice assistant is not set up: add GROQ_API_KEY to the environment." }, 503);

  const parsed = voiceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Invalid request." }, 400);

  try {
    if (!(await takeVoiceSlot(session.user.id))) {
      return json({ ok: false, error: "Today's voice command limit is used up. It resets at midnight." }, 429);
    }
    return json({ ok: true, plan: await decideActions(parsed.data, config) });
  } catch (error) {
    if (error instanceof VoiceError) return json({ ok: false, error: error.message }, error.status);
    console.error("Voice command failed", error);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
