/**
 * Offline test for the public website's voice navigation: local matching, the
 * allowlist, the AI answer check and the request sent to the AI. No database and
 * no API key needed: the AI service is replaced by a fake fetch.
 * Usage: npm run test:voice (runs after the admin voice test)
 */
import assert from "node:assert/strict";
import { isPublicPath, lineText, matchLocally, navActionSchema, resolveNav, type VoiceCatalog } from "@/lib/voice/public";
import { buildNavMessage, decideNav, parseNavAction, publicVoiceConfig, publicVoiceEnabled } from "@/lib/voice/public-ai";

let passed = 0;
const step = (name: string) => console.log(`  ok ${String(++passed).padStart(2)}  ${name}`);

const catalog: VoiceCatalog = {
  categories: [
    { name: "White Onion", slug: "white-onion" },
    { name: "Red Onion", slug: "red-onion" },
    { name: "Garlic", slug: "garlic" },
  ],
  products: [
    { name: "Dehydrated White Onion Powder", slug: "white-onion-powder", categorySlug: "white-onion" },
    { name: "Dehydrated White Onion Flakes", slug: "white-onion-flakes", categorySlug: "white-onion" },
    { name: "Dehydrated Red Onion Powder", slug: "red-onion-powder", categorySlug: "red-onion" },
    { name: "Dehydrated Garlic Powder", slug: "garlic-powder", categorySlug: "garlic" },
    { name: "Dehydrated Garlic Flakes", slug: "garlic-flakes", categorySlug: "garlic" },
  ],
};

const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;

async function main() {
  console.log("Public voice navigation");

  // Local matching in three languages.
  assert.deepEqual(matchLocally("લસણ પાવડર બતાવો", catalog), { type: "product", slug: "garlic-powder" });
  assert.deepEqual(matchLocally("लहसुन फ्लेक्स दिखाओ", catalog), { type: "product", slug: "garlic-flakes" });
  assert.deepEqual(matchLocally("show me white onion powder", catalog), { type: "product", slug: "white-onion-powder" });
  assert.deepEqual(matchLocally("સફેદ ડુંગળી", catalog), { type: "category", slug: "white-onion" });
  assert.deepEqual(matchLocally("garlic", catalog), { type: "category", slug: "garlic" });
  step("products and categories match locally (Gujarati, Hindi, English)");

  assert.deepEqual(matchLocally("Contact ખોલો", catalog), { type: "page", page: "contact" });
  assert.deepEqual(matchLocally("अपने बारे में बताओ", catalog), { type: "page", page: "about" });
  assert.deepEqual(matchLocally("why choose us", catalog), { type: "page", page: "why" });
  assert.deepEqual(matchLocally("બધી પ્રોડક્ટ બતાવો", catalog), { type: "page", page: "products" });
  assert.deepEqual(matchLocally("go home", catalog), { type: "page", page: "home" });
  step("pages match locally");

  assert.deepEqual(matchLocally("ભાવ પૂછવો છે", catalog), { type: "quote" });
  assert.deepEqual(matchLocally("લસણ પાવડરનો ભાવ", catalog), { type: "product", slug: "garlic-powder", enquiry: true });
  assert.deepEqual(matchLocally("નીચે જાઓ", catalog), { type: "scroll", direction: "down" });
  assert.deepEqual(matchLocally("go back", catalog), { type: "back" });
  step("quote, scroll and back match locally");

  // Unsure -> null, so the AI (or "please repeat") decides.
  assert.equal(matchLocally("onion powder", catalog), null, "two onion powders: ask the AI");
  assert.equal(matchLocally("what is your MOQ for delivery to Dubai?", catalog), null);
  assert.equal(matchLocally("   ", catalog), null);
  step("unclear or ambiguous commands are not guessed");

  // Allowlist: only public paths, only real slugs.
  for (const bad of ["/admin", "/admin/products", "/API/voice", "/_next/data", "//evil.com", "https://evil.com", "/x y", "\\evil"]) {
    assert.equal(isPublicPath(bad), false, bad);
  }
  for (const good of ["/", "/contact", "/products/garlic/garlic-powder#enquiry", "/administration"]) assert.equal(isPublicPath(good), true, good);
  assert.deepEqual(resolveNav({ type: "product", slug: "garlic-powder" }, catalog, "gu"), { kind: "go", href: "/products/garlic/garlic-powder", line: "open", name: "Dehydrated Garlic Powder" });
  assert.equal(resolveNav({ type: "product", slug: "garlic-powder", enquiry: true }, catalog, "en").kind, "go");
  assert.equal(resolveNav({ type: "category", slug: "../admin" }, catalog, "en").kind, "none");
  assert.equal(resolveNav({ type: "product", slug: "nope" }, catalog, "en").kind, "none");
  assert.equal(navActionSchema.safeParse({ type: "page", page: "admin" }).success, false);
  assert.equal(navActionSchema.safeParse({ type: "click", id: 3 }).success, false);
  assert.equal(navActionSchema.safeParse({ type: "navigate", path: "/admin" }).success, false);
  step("allowlist: admin, API, external and unknown targets are refused");

  // The AI's answer is checked against the catalog.
  assert.deepEqual(parseNavAction({ type: "product", slug: "garlic-flakes" }, catalog), { type: "product", slug: "garlic-flakes" });
  assert.deepEqual(parseNavAction({ type: "product", slug: "invented" }, catalog), { type: "none", why: "unclear" });
  assert.deepEqual(parseNavAction({ type: "navigate", path: "/admin" }, catalog), { type: "none", why: "unclear" });
  assert.deepEqual(parseNavAction("garbage", catalog), { type: "none", why: "unclear" });
  assert.deepEqual(parseNavAction({ type: "none", why: "offtopic" }, catalog), { type: "none", why: "offtopic" });
  step("AI answers outside the allowlist become 'please repeat'");

  // Settings.
  assert.equal(publicVoiceConfig(env({})), null);
  const cfg = publicVoiceConfig(env({ GROQ_API_KEY: "admin-key" }));
  assert.equal(cfg?.model, "openai/gpt-oss-20b");
  assert.equal(cfg?.sttModel, "whisper-large-v3-turbo");
  assert.equal(cfg?.apiKey, "admin-key");
  assert.equal(publicVoiceConfig(env({ GROQ_API_KEY: "admin-key", PUBLIC_VOICE_API_KEY: "public-key" }))?.apiKey, "public-key");
  assert.equal(publicVoiceEnabled(env({})), true);
  assert.equal(publicVoiceEnabled(env({ PUBLIC_VOICE_ENABLED: "false" })), false);
  step("settings: own key, small model, kill switch");

  // The request to the AI and the fixed spoken lines.
  const realFetch = globalThis.fetch;
  let sent: Record<string, unknown> = {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    sent = JSON.parse(String(init?.body));
    return Response.json({ choices: [{ message: { content: '```json\n{"type":"product","slug":"red-onion-powder"}\n```' } }] });
  }) as typeof fetch;
  try {
    const action = await decideNav({ text: "lal kanda no powder", lang: "gu" }, catalog, cfg!);
    assert.deepEqual(action, { type: "product", slug: "red-onion-powder" });
    assert.equal(sent.model, "openai/gpt-oss-20b");
    assert.deepEqual(sent.response_format, { type: "json_object" });
    const user = (sent.messages as { content: string }[])[1].content;
    assert.match(user, /red-onion-powder \| Dehydrated Red Onion Powder \| red-onion/);
    assert.doesNotMatch(buildNavMessage({ text: "x", lang: "en" }, catalog), /admin/);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(lineText("open", "gu", "Garlic"), "Garlic ખોલું છું");
  assert.equal(lineText("open", "en", "Contact"), "Opening Contact");
  step("AI request shape and spoken lines");

  console.log(`\n${passed} passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
