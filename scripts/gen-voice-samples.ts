// Renders the same short coaching script with each candidate voice, for picking by ear.
// Output: public/voice-samples/<voice>.mp3 + public/voice-samples/index.json
// Run: npx tsx --env-file=.env.local scripts/gen-voice-samples.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { VOICE_CANDIDATES } from "../lib/sarvam/voices";
import { textToSpeech } from "../lib/sarvam/tts";
import { LINES } from "../lib/coach/lines";

type Coach = Record<string, { anna: string }>;
const coach = {
  "ta-IN": JSON.parse(readFileSync("i18n/coach.ta-IN.json", "utf8")) as Coach,
  "hi-IN": JSON.parse(readFileSync("i18n/coach.hi-IN.json", "utf8")) as Coach,
};
const ids = ["three_more", "chest_up", "set_done", "one_more_strong"] as const;

function script(lang: "ta-IN" | "hi-IN" | "en-IN") {
  return ids.map(id => (lang === "en-IN" ? LINES[id].en : coach[lang][id].anna)).join(" ");
}

async function main() {
  mkdirSync("public/voice-samples", { recursive: true });
  const index: { id: string; lang: string; gender: string; style: string; text: string; file: string }[] = [];
  for (const v of VOICE_CANDIDATES) {
    const text = script(v.lang);
    try {
      const mp3 = await textToSpeech({ text, lang: v.lang, speaker: v.id, pace: 1.05 });
      writeFileSync(`public/voice-samples/${v.id}.mp3`, mp3);
      index.push({ ...v, text, file: `/voice-samples/${v.id}.mp3` });
      console.log(`✅ ${v.id} (${mp3.length} bytes)`);
    } catch (e) {
      console.log(`❌ ${v.id}: ${(e as Error).message}`);
    }
  }
  writeFileSync("public/voice-samples/index.json", JSON.stringify(index, null, 2) + "\n");
}

main();
