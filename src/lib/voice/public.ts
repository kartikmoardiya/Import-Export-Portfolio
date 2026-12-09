import { z } from "zod";
import { VOICE_LANG_KEYS, type VoiceLang } from "@/lib/voice/types";

// The public website's voice helper. It can ONLY move the visitor around the
// public site: open a page, a category or a product, open the price-enquiry
// form, scroll, or go back. Nothing else exists here, so nothing else can happen,
// whatever a visitor says or the AI answers.
//
// Shared by the browser (local matching, running the action) and the API route
// (checking the AI's answer). No server-only imports.

// ------------------------------------------------------------------ catalog

/** Names and slugs of everything a visitor can open. Built on the server from the live catalog. */
export type VoiceCatalog = {
  categories: { name: string; slug: string }[];
  products: { name: string; slug: string; categorySlug: string }[];
};

/** The public pages, with words visitors may use for them. Checked in this order. */
export const PUBLIC_PAGES = [
  { key: "why", path: "/why-choose-us", name: { gu: "Why choose us", hi: "Why choose us", en: "Why choose us" }, words: ["why choose", "why us", "why", "કેમ અમને", "શા માટે", "કેમ પસંદ", "क्यों चुने", "क्यों"] },
  { key: "about", path: "/about", name: { gu: "About us", hi: "About us", en: "About us" }, words: ["about", "company", "who are you", "અમારા વિશે", "વિશે", "કંપની", "हमारे बारे", "बारे में", "कंपनी"] },
  { key: "contact", path: "/contact", name: { gu: "Contact", hi: "Contact", en: "Contact" }, words: ["contact", "phone", "address", "email", "call", "સંપર્ક", "કોન્ટેક્ટ", "કોન્ટેકટ", "ફોન", "સરનામું", "ઈમેલ", "संपर्क", "कॉन्टैक्ट", "कांटेक्ट", "फोन", "फ़ोन", "पता"] },
  { key: "products", path: "/products", name: { gu: "Products", hi: "Products", en: "Products" }, words: ["products", "product", "catalog", "catalogue", "range", "items", "પ્રોડક્ટ", "પ્રોડકટ", "ઉત્પાદન", "માલ", "પ્રોડક્ટ્સ", "प्रोडक्ट", "उत्पाद", "माल"] },
  { key: "home", path: "/", name: { gu: "Home", hi: "Home", en: "Home" }, words: ["home", "main page", "start", "હોમ", "મુખ્ય", "होम", "मुख्य"] },
] as const;

const BLOCKED = /^\/(admin|api|_next)(\/|$|\?|#)/i;

/** True only for a path on this site that is not admin, API or internal. */
export function isPublicPath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return false;
  if (/[\s<>"']/.test(path)) return false;
  return !BLOCKED.test(path);
}

// ------------------------------------------------------------------ actions

export const NAV_DIRECTIONS = ["up", "down", "top", "bottom"] as const;

/** What the voice helper may do. The AI's answer must be exactly one of these. */
export const navActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("page"), page: z.enum(PUBLIC_PAGES.map((p) => p.key) as [string, ...string[]]) }),
  z.object({ type: z.literal("category"), slug: z.string().max(120) }),
  z.object({ type: z.literal("product"), slug: z.string().max(120), enquiry: z.boolean().optional() }),
  z.object({ type: z.literal("quote") }),
  z.object({ type: z.literal("scroll"), direction: z.enum(NAV_DIRECTIONS) }),
  z.object({ type: z.literal("back") }),
  /** Nothing to open: a question (not navigation) or speech that made no sense. */
  z.object({ type: z.literal("none"), why: z.enum(["offtopic", "unclear"]).default("unclear") }),
]);
export type NavAction = z.infer<typeof navActionSchema>;

export const navRequestSchema = z.object({
  text: z.string().trim().min(1).max(200),
  lang: z.enum(VOICE_LANG_KEYS as [VoiceLang, ...VoiceLang[]]),
});
export type NavRequest = z.infer<typeof navRequestSchema>;

export type NavApiResponse = { ok: true; action: NavAction } | { ok: false; error: "limit" | "off" | "invalid" | "failed" };
export type NavTranscribeResponse = { ok: true; text: string } | { ok: false; error: "limit" | "off" | "invalid" | "failed" };

/** What the browser should do, after checking the action against the allowlist and the catalog. */
export type NavStep =
  | { kind: "go"; href: string; line: LineKey; name: string }
  | { kind: "quote"; line: LineKey; name: string }
  | { kind: "scroll"; direction: (typeof NAV_DIRECTIONS)[number]; line: LineKey; name: string }
  | { kind: "back"; line: LineKey; name: string }
  | { kind: "none"; line: LineKey; name: string };

/** Turn an action into something safe to run, or a "none" when it names nothing real. */
export function resolveNav(action: NavAction, catalog: VoiceCatalog, lang: VoiceLang): NavStep {
  const unclear: NavStep = { kind: "none", line: "unclear", name: "" };
  const go = (href: string, name: string): NavStep => (isPublicPath(href) ? { kind: "go", href, line: "open", name } : unclear);
  switch (action.type) {
    case "page": {
      const page = PUBLIC_PAGES.find((p) => p.key === action.page);
      return page ? go(page.path, page.name[lang]) : unclear;
    }
    case "category": {
      const c = catalog.categories.find((x) => x.slug === action.slug);
      return c ? go(`/products/${encodeURIComponent(c.slug)}`, c.name) : unclear;
    }
    case "product": {
      const p = catalog.products.find((x) => x.slug === action.slug);
      if (!p || !p.categorySlug) return unclear;
      const step = go(`/products/${encodeURIComponent(p.categorySlug)}/${encodeURIComponent(p.slug)}${action.enquiry ? "#enquiry" : ""}`, p.name);
      return step.kind === "go" && action.enquiry ? { ...step, line: "quote" } : step;
    }
    case "quote":
      return { kind: "quote", line: "quote", name: "" };
    case "scroll":
      return { kind: "scroll", direction: action.direction, line: "ok", name: "" };
    case "back":
      return { kind: "back", line: "ok", name: "" };
    case "none":
      return { kind: "none", line: action.why === "offtopic" ? "offtopic" : "unclear", name: "" };
    default:
      return unclear;
  }
}

// ------------------------------------------------------------------ spoken lines

export const LINE_KEYS = ["open", "quote", "ok", "offtopic", "unclear", "busy", "hello"] as const;
export type LineKey = (typeof LINE_KEYS)[number];

/** Everything the helper says. Fixed sentences only: the AI never writes what is spoken. */
export const LINES: Record<LineKey, Record<VoiceLang, string>> = {
  open: { gu: "{name} ખોલું છું", hi: "{name} खुल रहा है", en: "Opening {name}" },
  quote: { gu: "ભાવ પૂછવાનું ફોર્મ ખોલું છું", hi: "दाम पूछने का फ़ॉर्म खुल रहा है", en: "Opening the price enquiry form" },
  ok: { gu: "ઠીક છે", hi: "ठीक है", en: "Okay" },
  offtopic: {
    gu: "માફ કરજો, હું ફક્ત વેબસાઇટના પેજ ખોલવામાં મદદ કરું છું. સવાલ માટે Contact પેજ જુઓ.",
    hi: "माफ़ कीजिए, यहाँ सिर्फ़ वेबसाइट के पेज खोले जा सकते हैं। सवाल के लिए Contact पेज देखिए।",
    en: "Sorry, I can only help you move around this website. For questions, please see the Contact page.",
  },
  unclear: {
    gu: "સમજાયું નહીં. પ્રોડક્ટ કે પેજનું નામ બોલો, જેમ કે લસણ પાવડર કે Contact.",
    hi: "समझ नहीं आया। प्रोडक्ट या पेज का नाम बोलिए, जैसे लहसुन पाउडर या Contact।",
    en: "Sorry, I did not catch that. Say a product or page name, like garlic powder or contact.",
  },
  busy: {
    gu: "અત્યારે વોઇસ મદદ વ્યસ્ત છે. પ્રોડક્ટ કે પેજનું નામ ચોખ્ખું બોલો અથવા લખો.",
    hi: "अभी वॉइस मदद व्यस्त है। प्रोडक्ट या पेज का नाम साफ़ बोलिए या लिखिए।",
    en: "Voice help is busy right now. Please say or type a product or page name.",
  },
  hello: {
    gu: "ક્યાં જવું છે? જેમ કે: લસણ પાવડર બતાવો, Contact ખોલો, ભાવ પૂછવો છે.",
    hi: "कहाँ जाना है? जैसे: लहसुन पाउडर दिखाओ, Contact खोलो, दाम पूछना है।",
    en: "Where would you like to go? For example: show garlic powder, open contact, ask for a price.",
  },
};

export function lineText(key: LineKey, lang: VoiceLang, name = ""): string {
  return LINES[key][lang].replace("{name}", name).trim();
}

// ------------------------------------------------------------------ local matching (no AI)

/** Gujarati / Hindi / spoken words -> the English word used in product and category names. */
export const NAV_ALIASES: [string[], string][] = [
  [["ડુંગળી", "ડુંગળ", "કાંદા", "કાંદો", "प्याज", "प्याज़", "pyaj", "pyaaz", "kanda", "dungli"], "onion"],
  [["લસણ", "લસન", "लहसुन", "लसुन", "lasan", "lahsun", "lehsun"], "garlic"],
  [["સફેદ", "ધોળી", "सफेद", "सफ़ेद", "safed"], "white"],
  [["લાલ", "लाल", "laal", "lal"], "red"],
  [["ગુલાબી", "गुलाबी", "gulabi"], "pink"],
  [["પાવડર", "પાઉડર", "ભૂકો", "पाउडर", "पावडर", "powdar"], "powder"],
  [["ફ્લેક્સ", "ફ્લેક", "ફલેક્સ", "फ्लेक्स", "फ्लेक"], "flakes"],
  [["કિબલ્ડ", "કટકા", "ટુકડા", "किबल्ड", "टुकड़े"], "kibbled"],
  [["ગ્રેન્યુલ્સ", "દાણા", "ग्रेन्यूल्स", "दाने"], "granules"],
  [["મિન્સ્ડ", "ઝીણી", "मिन्स्ड"], "minced"],
  [["ચોપ્ડ", "સમારેલી", "चॉप्ड"], "chopped"],
  [["તળેલી", "તળેલું", "ફ્રાઇડ", "तली", "फ्राइड"], "fried"],
  [["શેકેલી", "શેકેલું", "ટોસ્ટેડ", "भुनी", "टोस्टेड"], "toasted"],
];

const QUOTE_WORDS = ["quote", "quotation", "price", "rate", "enquiry", "inquiry", "order", "buy", "ભાવ", "કિંમત", "પૂછપરછ", "એન્ક્વાયરી", "ઇન્ક્વાયરી", "ઓર્ડર", "ખરીદ", "भाव", "कीमत", "क़ीमत", "दाम", "रेट", "इन्क्वायरी", "पूछताछ", "ऑर्डर", "खरीद"];
const BACK_WORDS = ["back", "previous", "પાછા", "પાછું", "પાછળ", "પાછો", "पीछे", "वापस"];
const SCROLL_WORDS: [string[], (typeof NAV_DIRECTIONS)[number]][] = [
  [["top", "શરૂઆત", "સૌથી ઉપર", "सबसे ऊपर"], "top"],
  [["bottom", "end", "footer", "છેલ્લે", "સૌથી નીચે", "सबसे नीचे"], "bottom"],
  [["down", "નીચે", "नीचे"], "down"],
  [["up", "ઉપર", "ऊपर"], "up"],
];

/** Words in names that say nothing about which item is meant. */
const FILLER = new Set(["dehydrated", "dried", "dry", "the", "and", "of", "a", "an", "&", "-", "premium", "natural", "pure"]);

export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?।'"()\[\]{}:;|/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const stem = (w: string) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w);

/** The English words a command stands for: its own Latin words plus every alias found in it. */
function commandWords(text: string): Set<string> {
  const t = normalize(text);
  const words = new Set(t.split(" ").filter(Boolean).map(stem));
  for (const [aliases, english] of NAV_ALIASES) {
    if (aliases.some((a) => t.includes(normalize(a)))) words.add(stem(english));
  }
  return words;
}

function nameWords(name: string): string[] {
  return [...new Set(normalize(name).split(" ").map(stem).filter((w) => w && !FILLER.has(w)))];
}

const hasAny = (t: string, list: readonly string[]) =>
  list.some((w) => {
    const n = normalize(w);
    // Short Latin words must match a whole word ("up" is not inside "powder up"-style text by accident).
    return /^[a-z ]+$/.test(n) ? new RegExp(`(^| )${n}( |$)`).test(t) : t.includes(n);
  });

type Hit = { size: number; action: NavAction };

/** Best catalog item whose every meaningful name word was said. null when none, or a tie. */
function bestCatalogHit(words: Set<string>, catalog: VoiceCatalog, enquiry: boolean): NavAction | null | "tie" {
  const hits: Hit[] = [];
  for (const p of catalog.products) {
    const w = nameWords(p.name);
    if (w.length && w.every((x) => words.has(x))) hits.push({ size: w.length + 0.5, action: { type: "product", slug: p.slug, ...(enquiry ? { enquiry: true } : {}) } });
  }
  for (const c of catalog.categories) {
    const w = nameWords(c.name);
    if (w.length && w.every((x) => words.has(x))) hits.push({ size: w.length, action: { type: "category", slug: c.slug } });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => b.size - a.size);
  if (hits.length > 1 && hits[0].size === hits[1].size) return "tie";
  return hits[0].action;
}

/**
 * Understand a command without the AI. Returns an action only when it is clear;
 * null means "ask the AI" (or, without AI, "please say it again").
 */
export function matchLocally(text: string, catalog: VoiceCatalog): NavAction | null {
  const t = normalize(text);
  if (!t) return null;
  const words = commandWords(t);
  const wantsQuote = hasAny(t, QUOTE_WORDS);

  const hit = bestCatalogHit(words, catalog, wantsQuote);
  if (hit === "tie") return null;
  if (hit) return hit.type === "category" && wantsQuote ? null : hit;

  // Product words were said but matched no single item ("onion powder" with three onion powders): let the AI ask or pick.
  const productish = NAV_ALIASES.some(([, en]) => words.has(stem(en)));
  if (wantsQuote) return productish ? null : { type: "quote" };

  const page = PUBLIC_PAGES.find((p) => hasAny(t, p.words));
  if (page && !productish) return { type: "page", page: page.key };
  if (productish) return null;

  if (hasAny(t, BACK_WORDS)) return { type: "back" };
  const scroll = SCROLL_WORDS.find(([list]) => hasAny(t, list));
  if (scroll) return { type: "scroll", direction: scroll[1] };
  return null;
}
