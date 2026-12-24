// Calls each Sarvam product once to check the key, models and request shapes.
// Run: npm run smoke   (reads SARVAM_API_KEY from .env.local)
import { textToSpeech } from "../lib/sarvam/tts";
import { speechToText } from "../lib/sarvam/stt";
import { chat, CHAT_FAST } from "../lib/sarvam/chat";
import { decide } from "../lib/sarvam/prism";
import { translate, transliterate, detectLanguage } from "../lib/sarvam/translate";

type Step = { name: string; run: () => Promise<string> };
let mp3: Buffer | null = null;

const steps: Step[] = [
  {
    name: "Bulbul (TTS)",
    run: async () => {
      mp3 = await textToSpeech({ text: "சூப்பர்! இன்னும் மூணு தான்!", lang: "ta-IN" });
      return `${mp3.length} bytes of mp3`;
    },
  },
  {
    name: "Saaras (STT, round trip of the Bulbul audio)",
    run: async () => {
      if (!mp3) throw new Error("no audio from Bulbul step");
      const r = await speechToText({
        audio: new Blob([new Uint8Array(mp3)], { type: "audio/mpeg" }),
        filename: "clip.mp3",
        lang: "ta-IN", // auto-detect ("unknown") misreads short Tamil clips as Kannada
      });
      return `"${r.transcript}" (${r.language_code}, p=${r.language_probability ?? "?"})`;
    },
  },
  {
    name: "Sarvam 105B (chat, fast model)",
    run: async () =>
      chat({
        model: CHAT_FAST,
        maxTokens: 60,
        messages: [
          { role: "system", content: "You are a warm older-brother fitness coach. Reply in Tamil, one short sentence." },
          { role: "user", content: "I just finished 10 squats." },
        ],
      }),
  },
  {
    name: "Prism (decisions)",
    run: async () => {
      const a = await decide(
        { set: 2, of: 3, rep_ms: [1400, 1500, 1700, 2100, 2600], form_score: 81, said: "konjam tired" },
        {
          push: { type: "noul", instructions: "Can the user safely do one more set with good form?" },
          intent: {
            type: "choice",
            criteria: { more: "wants to continue", tired: "says they are tired", done: "wants to stop" },
          },
        },
      );
      return JSON.stringify(a);
    },
  },
  {
    name: "Mayura (translate, colloquial)",
    run: async () => translate({ input: "Keep your chest up!", to: "ta-IN", mode: "modern-colloquial" }),
  },
  {
    name: "Mayura (transliterate)",
    run: async () => transliterate({ input: "ragi dosa", from: "en-IN", to: "ta-IN" }),
  },
  {
    name: "Mayura (language ID)",
    run: async () => JSON.stringify(await detectLanguage("ரெண்டு இட்லி சாம்பார்")),
  },
];

async function main() {
  let failed = 0;
  for (const s of steps) {
    const t = Date.now();
    try {
      const out = await s.run();
      console.log(`✅ ${s.name} · ${Date.now() - t} ms\n   ${out}`);
    } catch (e) {
      failed++;
      console.log(`❌ ${s.name} · ${Date.now() - t} ms\n   ${(e as Error).message}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

main();
