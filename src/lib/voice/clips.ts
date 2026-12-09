import type { LineKey } from "@/lib/voice/public";
import type { VoiceLang } from "@/lib/voice/types";

// Pre-recorded spoken lines in public/voice/<lang>/<key>.mp3, played when the
// visitor's device has no voice for the chosen language (common for Gujarati on
// iPhone and Windows). Written by `npm run voice:clips`; empty until that has run.
export const VOICE_CLIPS: Partial<Record<VoiceLang, LineKey[]>> = {};
