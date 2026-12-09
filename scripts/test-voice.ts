/**
 * Offline test for the voice assistant's server side: provider settings, the prompt,
 * the request sent to Groq, and how the AI's answer is checked. Needs no database and
 * no API key: the AI service is replaced by a fake fetch.
 * Usage: npm run test:voice
 */
import assert from "node:assert/strict";
import { decideActions, extractJson, parsePlan, transcribe, voiceConfig, VoiceError } from "@/lib/voice/llm";
import { buildUserMessage, VOICE_SYSTEM_PROMPT } from "@/lib/voice/prompt";
import { isNo, isStop, isYes, voiceRequestSchema, type VoiceRequest } from "@/lib/voice/types";

let passed = 0;
const step = (name: string) => console.log(`  ok ${String(++passed).padStart(2)}  ${name}`);

const realFetch = globalThis.fetch;
type Call = { url: string; init: RequestInit };
function fakeFetch(reply: (call: Call) => Response): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    return reply(call);
  }) as typeof fetch;
  return calls;
}
const chatReply = (content: string) => Response.json({ choices: [{ message: { content } }] });

const request: VoiceRequest = voiceRequestSchema.parse({
  transcript: "White Onion Powder ડિલીટ કર",
  lang: "gu",
  page: { path: "/admin/products", title: "Admin | Jay Dwarkesh", heading: "Products" },
  elements: [
    { id: 1, kind: "link", label: "Products", href: "/admin/products" },
    { id: 2, kind: "input", label: "Search products", value: "" },
    { id: 3, kind: "button", label: "Delete", context: "White Onion Powder Active" },
    { id: 4, kind: "select", label: "Status", options: ["New", "Replied", "Closed"], value: "New" },
  ],
});

async function main() {
  console.log("Voice assistant (offline)");

  // --- settings
  assert.equal(voiceConfig({} as NodeJS.ProcessEnv), null);
  const groq = voiceConfig({ GROQ_API_KEY: " gsk_test " } as unknown as NodeJS.ProcessEnv);
  assert.deepEqual(groq, {
    provider: "groq",
    baseUrl: "https://api.groq.com/openai/v1",
    apiKey: "gsk_test",
    model: "openai/gpt-oss-120b",
    sttModel: "whisper-large-v3",
  });
  const other = voiceConfig({
    VOICE_LLM_PROVIDER: "openai-compatible",
    VOICE_LLM_BASE_URL: "https://llm.example.com/v1/",
    VOICE_LLM_API_KEY: "k",
    VOICE_LLM_MODEL: "some-model",
  } as unknown as NodeJS.ProcessEnv);
  assert.equal(other?.baseUrl, "https://llm.example.com/v1");
  assert.equal(other?.model, "some-model");
  assert.equal(voiceConfig({ VOICE_LLM_PROVIDER: "openai-compatible", VOICE_LLM_API_KEY: "k" } as unknown as NodeJS.ProcessEnv), null);
  step("provider settings come from environment variables; no key = off");

  // --- prompt
  const msg = buildUserMessage(request);
  assert.match(msg, /#3 button "Delete" row: "White Onion Powder Active"/);
  assert.match(msg, /#4 select "Status" value: "New" options: "New", "Replied", "Closed"/);
  assert.match(msg, /answer "say" in ગુજરાતી/);
  assert.match(VOICE_SYSTEM_PROMPT, /\/admin\/enquiries/);
  assert.match(VOICE_SYSTEM_PROMPT, /ડુંગળી/);
  assert.doesNotMatch(VOICE_SYSTEM_PROMPT, /\d{4}-\d{2}-\d{2}T/); // nothing changing in the cached part
  step("prompt lists the page elements, the site map and the glossary");

  // --- answer checking
  assert.deepEqual(extractJson('```json\n{"actions":[{"type":"back"}]}\n```'), { actions: [{ type: "back" }] });
  assert.equal(extractJson("no json here"), null);
  const plan = parsePlan({ actions: [{ type: "click", id: "3", say: "ડિલીટ દબાવું છું" }], done: false }, "gu");
  assert.deepEqual(plan, { actions: [{ type: "click", id: 3, say: "ડિલીટ દબાવું છું" }], done: false });
  const bad = parsePlan({ actions: [{ type: "navigate", path: "https://evil.example.com" }] }, "gu");
  assert.equal(bad.actions[0].type, "say");
  assert.equal(parsePlan({ actions: [{ type: "navigate", path: "//evil.example.com" }] }, "en").actions[0].type, "say");
  assert.equal(parsePlan({ actions: [{ type: "run_script", code: "alert(1)" }] }, "hi").actions[0].type, "say");
  assert.equal(parsePlan(null, "gu").actions[0].type, "say");
  step("unknown actions and links to other sites become a polite 'please repeat'");

  // --- request to Groq
  const calls = fakeFetch(() => chatReply('{"actions":[{"type":"click","id":3,"say":"ડિલીટ દબાવું છું"}],"done":false}'));
  const got = await decideActions(request, groq!);
  assert.equal(got.actions[0].type, "click");
  assert.equal(calls[0].url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer gsk_test");
  const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
  assert.equal(body.model, "openai/gpt-oss-120b");
  assert.deepEqual(body.response_format, { type: "json_object" });
  assert.equal(body.reasoning_effort, "low");
  assert.equal(body.temperature, 0);
  step("Groq request: model, JSON mode, low reasoning, key in the header only");

  fakeFetch(() => new Response("nope", { status: 401 }));
  await assert.rejects(decideActions(request, groq!), (e) => e instanceof VoiceError && /API key/.test(e.message));
  fakeFetch(() => new Response("slow down", { status: 429 }));
  await assert.rejects(decideActions(request, groq!), (e) => e instanceof VoiceError && e.status === 429);
  step("wrong key and rate limit give clear errors");

  const sttCalls = fakeFetch(() => Response.json({ text: " Products ખોલ " }));
  assert.equal(await transcribe(new Blob(["x"], { type: "audio/webm" }), "gu", groq!), "Products ખોલ");
  const form = sttCalls[0].init.body as FormData;
  assert.equal(sttCalls[0].url, "https://api.groq.com/openai/v1/audio/transcriptions");
  assert.equal(form.get("model"), "whisper-large-v3");
  assert.equal(form.get("language"), "gu");
  step("Whisper request sends the audio with the chosen language");

  // --- spoken yes / no / stop
  for (const w of ["હા", "Yes.", "haan", "हाँ", "ઓકે"]) assert.ok(isYes(w), w);
  for (const w of ["ના", "no", "नहीं", "cancel"]) assert.ok(isNo(w), w);
  for (const w of ["stop", "બંધ કર", "रुको"]) assert.ok(isStop(w), w);
  assert.ok(!isYes("હા, Products ખોલ") && !isStop("stop watch products"));
  step("yes / no / stop words in Gujarati, Hindi and English");

  console.log(`\n${passed} checks passed.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    globalThis.fetch = realFetch;
  });
