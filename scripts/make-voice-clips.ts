/**
 * Records the voice helper's fixed sentences as MP3 files, once, for visitors
 * whose phone or computer has no voice for Gujarati or Hindi (common on iPhone
 * and Windows). Uses Google Cloud Text-to-Speech; its free monthly allowance is
 * far more than the ~25 short sentences this makes.
 *
 * Usage:  GOOGLE_TTS_API_KEY=... npm run voice:clips
 * Writes public/voice/<lang>/<line>.mp3 and src/lib/voice/clips.ts. Commit both.
 * Optional: VOICE_CLIP_VOICE_GU / _HI / _EN to pick a voice name (e.g. gu-IN-Chirp3-HD-Aoede).
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { LINE_KEYS, lineText, type LineKey } from "@/lib/voice/public";
import { VOICE_LANG_KEYS, VOICE_LANGS, type VoiceLang } from "@/lib/voice/types";

async function synth(text: string, lang: VoiceLang, key: string): Promise<Buffer> {
  const name = process.env[`VOICE_CLIP_VOICE_${lang.toUpperCase()}`];
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: VOICE_LANGS[lang].bcp47, ...(name ? { name } : {}) },
      audioConfig: { audioEncoding: "MP3" },
    }),
  });
  if (!res.ok) throw new Error(`Google TTS ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { audioContent: string };
  return Buffer.from(data.audioContent, "base64");
}

async function main() {
  const key = process.env.GOOGLE_TTS_API_KEY?.trim();
  if (!key) throw new Error("Set GOOGLE_TTS_API_KEY (Google Cloud console > APIs > Text-to-Speech > Credentials).");
  const made: Partial<Record<VoiceLang, LineKey[]>> = {};
  for (const lang of VOICE_LANG_KEYS) {
    const dir = path.join("public", "voice", lang);
    await mkdir(dir, { recursive: true });
    for (const line of LINE_KEYS) {
      // Lines with a product or page name are recorded without the name ("ખોલું છું"); the name is shown on screen.
      const text = lineText(line, lang, "");
      await writeFile(path.join(dir, `${line}.mp3`), await synth(text, lang, key));
      (made[lang] ??= []).push(line);
      console.log(`  ${lang}/${line}.mp3  ${text}`);
    }
  }
  const file = `import type { LineKey } from "@/lib/voice/public";
import type { VoiceLang } from "@/lib/voice/types";

// Pre-recorded spoken lines in public/voice/<lang>/<key>.mp3, played when the
// visitor's device has no voice for the chosen language (common for Gujarati on
// iPhone and Windows). Written by \`npm run voice:clips\`; empty until that has run.
export const VOICE_CLIPS: Partial<Record<VoiceLang, LineKey[]>> = ${JSON.stringify(made)};
`;
  await writeFile(path.join("src", "lib", "voice", "clips.ts"), file);
  console.log("\nDone. Commit public/voice and src/lib/voice/clips.ts.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
