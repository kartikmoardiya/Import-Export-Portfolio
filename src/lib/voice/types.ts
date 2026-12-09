import { z } from "zod";

// Shapes shared by the voice assistant's browser code and its API routes.
// Safe to import in client components (no server-only imports).

export const VOICE_LANGS = {
  gu: { label: "ગુજરાતી", bcp47: "gu-IN" },
  hi: { label: "हिंदी", bcp47: "hi-IN" },
  en: { label: "English", bcp47: "en-IN" },
} as const;
export type VoiceLang = keyof typeof VOICE_LANGS;
export const VOICE_LANG_KEYS = Object.keys(VOICE_LANGS) as VoiceLang[];

/** How many times one spoken command may go page -> AI -> action before it stops. */
export const MAX_ROUNDS = 5;

export const ELEMENT_KINDS = ["link", "button", "input", "textarea", "select", "checkbox"] as const;

/** One thing on the page the assistant may act on, as the browser scan saw it. */
export const pageElementSchema = z.object({
  id: z.number().int().min(1).max(1000),
  kind: z.enum(ELEMENT_KINDS),
  label: z.string().max(200),
  /** Text of the table row (or marked area) the element sits in, e.g. the product name. */
  context: z.string().max(200).optional(),
  href: z.string().max(300).optional(),
  value: z.string().max(200).optional(),
  options: z.array(z.string().max(100)).max(40).optional(),
  inView: z.boolean().optional(),
  danger: z.boolean().optional(),
});
export type PageElement = z.infer<typeof pageElementSchema>;

export const voiceRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(1000),
  lang: z.enum(VOICE_LANG_KEYS as [VoiceLang, ...VoiceLang[]]),
  round: z.number().int().min(1).max(MAX_ROUNDS).default(1),
  page: z.object({
    path: z.string().max(300),
    title: z.string().max(200),
    heading: z.string().max(200).optional(),
  }),
  elements: z.array(pageElementSchema).max(300),
  /** What was already done for this command (earlier rounds) and the last few commands. */
  history: z.array(z.string().max(300)).max(10).default([]),
});
export type VoiceRequest = z.infer<typeof voiceRequestSchema>;

const say = z.string().trim().max(300).default("");
const elementId = z.coerce.number().int().min(1).max(1000);

export const voiceActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), id: elementId, say }),
  z.object({ type: z.literal("fill"), id: elementId, value: z.string().max(2000), say }),
  z.object({ type: z.literal("select"), id: elementId, option: z.string().max(200), say }),
  z.object({ type: z.literal("navigate"), path: z.string().regex(/^\/(?!\/)\S*$/, "Same-site path only").max(300), say }),
  z.object({ type: z.literal("scroll"), direction: z.enum(["up", "down", "top", "bottom"]), say }),
  z.object({ type: z.literal("back"), say }),
  /** No action: an answer, or a question back to the user when the command is unclear. */
  z.object({ type: z.literal("say"), say }),
]);
export type VoiceAction = z.infer<typeof voiceActionSchema>;

export const voicePlanSchema = z.object({
  actions: z.array(voiceActionSchema).min(1).max(6),
  /** false = the command needs the next page too (e.g. "open products and search garlic"). */
  done: z.boolean().default(true),
});
export type VoicePlan = z.infer<typeof voicePlanSchema>;

export type VoiceApiResponse = { ok: true; plan: VoicePlan } | { ok: false; error: string };
export type TranscribeApiResponse = { ok: true; text: string } | { ok: false; error: string };

// ------------------------------------------------------------ local words
// Yes / no / stop are recognised in the browser, without asking the AI.

const norm = (s: string) => s.trim().toLowerCase().replace(/[.,!?।]/g, "").replace(/\s+/g, " ");

const YES = ["હા", "હા કર", "હા ભાઈ", "કર", "કરી નાખ", "ઓકે", "yes", "yes please", "ok", "okay", "haa", "ha", "haan", "han", "हाँ", "हां", "हा", "करो", "कर दो", "ठीक है", "confirm", "do it"];
const NO = ["ના", "નહીં", "નથી કરવું", "no", "nahi", "na", "नहीं", "ना", "cancel", "રદ કર"];
const STOP = ["stop", "રહેવા દે", "બંધ કર", "બસ", "અટક", "रुको", "बस", "बंद करो", "stop listening"];

const matches = (text: string, words: string[]) => {
  const t = norm(text);
  return words.some((w) => t === norm(w));
};
export const isYes = (text: string) => matches(text, YES);
export const isNo = (text: string) => matches(text, NO);
export const isStop = (text: string) => matches(text, STOP);

/** Labels of buttons that delete or end something. Inside a confirm dialog they need a spoken "yes". */
export const DANGER_LABEL = /\b(delete|remove|discard|sign ?out|log ?out)\b|ડિલીટ|કાઢી|डिलीट|हटा/i;
