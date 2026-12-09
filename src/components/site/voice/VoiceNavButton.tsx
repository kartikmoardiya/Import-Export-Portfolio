import { getVoiceCatalog } from "@/lib/queries";
import { publicVoiceConfig, publicVoiceEnabled } from "@/lib/voice/public-ai";
import { VoiceNav } from "./VoiceNav";

/** The public voice helper. Hidden with PUBLIC_VOICE_ENABLED=false. Without an AI key it still works by name matching. */
export async function VoiceNavButton() {
  if (!publicVoiceEnabled()) return null;
  const catalog = await getVoiceCatalog();
  return <VoiceNav catalog={catalog} ai={publicVoiceConfig() !== null} />;
}
