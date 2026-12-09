import { getVoiceCatalog } from "@/lib/queries";
import { VoiceError } from "@/lib/voice/llm";
import { takePublicVoiceSlot } from "@/lib/voice/limit";
import { navRequestSchema, type NavApiResponse } from "@/lib/voice/public";
import { decideNav, publicVoiceConfig, publicVoiceEnabled } from "@/lib/voice/public-ai";
import { clientIp, fromOwnSite, noStore } from "@/lib/voice/public-request";

const json = (body: NavApiResponse, status = 200) => Response.json(body, { status, headers: noStore });

/**
 * POST { text, lang } -> { ok, action }. Public: the website's voice helper asks
 * here only when it could not match a command by itself. The answer is one
 * navigation action from the allowlist (src/lib/voice/public.ts), never free text.
 */
export async function POST(request: Request) {
  if (!fromOwnSite(request)) return json({ ok: false, error: "invalid" }, 403);
  const config = publicVoiceConfig();
  if (!publicVoiceEnabled() || !config) return json({ ok: false, error: "off" }, 503);

  const parsed = navRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "invalid" }, 400);

  try {
    if (!(await takePublicVoiceSlot(clientIp(request), "ai"))) return json({ ok: false, error: "limit" }, 429);
    const catalog = await getVoiceCatalog();
    return json({ ok: true, action: await decideNav(parsed.data, catalog, config) });
  } catch (error) {
    if (error instanceof VoiceError && error.status === 429) return json({ ok: false, error: "limit" }, 429);
    console.error("Public voice command failed", error);
    return json({ ok: false, error: "failed" }, 502);
  }
}
