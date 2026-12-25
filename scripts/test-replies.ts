// Makes spoken replies with Bulbul and sends them through /api/reply, to check Saaras + Prism end to end.
import { writeFileSync } from "node:fs";
import { textToSpeech } from "../lib/sarvam/tts";
import type { LangCode } from "../lib/sarvam/languages";

const OUT = process.argv[2] ?? "/tmp";
const ONLY = process.argv[3]; // optional: only run cases for this question
// [app language, spoken text, expected intent, question, language the reply is spoken in (default: app language)]
const CASES: [LangCode, string, string, ("one_more" | "tomorrow")?, LangCode?][] = [
  ["ta-IN", "ஆமா அண்ணா, இன்னொரு செட் போடலாம்!", "more"],
  ["ta-IN", "போதும் அண்ணா, இன்னைக்கு இது போதும்.", "done"],
  ["ta-IN", "ரொம்ப களைப்பா இருக்கு அண்ணா.", "tired"],
  ["ta-IN", "முட்டி வலிக்குது.", "pain"],
  ["hi-IN", "हाँ भैया, एक और सेट करते हैं!", "more"],
  ["hi-IN", "बस भैया, आज के लिए इतना काफी है।", "done"],
  ["en-IN", "Can you say that again?", "repeat"],
  // Answers to "See you tomorrow. Same time?"
  ["ta-IN", "கண்டிப்பா வருவேன் அண்ணா!", "yes", "tomorrow"],
  ["ta-IN", "நாளைக்கு முடியாது, பாக்கலாம்.", "no", "tomorrow"],
  ["hi-IN", "हाँ भैया, ज़रूर आऊँगा।", "yes", "tomorrow"],
  ["en-IN", "Maybe, not sure about tomorrow.", "no", "tomorrow"],
  // English answers while the app is in Tamil or Hindi
  ["ta-IN", "Yes yes.", "yes", "tomorrow", "en-IN"],
  ["ta-IN", "Yes, one more!", "more", "one_more", "en-IN"],
  ["ta-IN", "No, I'm done.", "done", "one_more", "en-IN"],
  ["hi-IN", "Okay sure, see you.", "yes", "tomorrow", "en-IN"],
];
const context = {
  exercise: "squat",
  setNumber: 3,
  totalSets: 3,
  stats: { reps: 10, targetReps: 10, avgRepMs: 1700, slowdown: 1.1, formScore: 88, flags: {}, avgDepth: 95, shallow: 0 },
};

async function main() {
  for (const [i, [lang, text, expect, question = "one_more", spoken = lang]] of CASES.entries()) {
    if (ONLY && question !== ONLY) continue;
    const audio = await textToSpeech({ text, lang: spoken, speaker: spoken === "ta-IN" ? "arun_ta_customer" : undefined });
    const file = `${OUT}/reply-${i}.mp3`;
    writeFileSync(file, audio);
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "reply.mp3");
    form.append("lang", lang);
    form.append("context", JSON.stringify(context));
    form.append("question", question);
    const r = await (await fetch("http://localhost:3001/api/reply", { method: "POST", body: form })).json();
    const ok = r.intent === expect ? "✓" : "✗";
    console.log(
      `${ok} [${lang}] expected ${expect.padEnd(6)} got ${String(r.intent).padEnd(7)} (${(r.intentConfidence * 100).toFixed(0)}%)`,
      `push ${(r.decision?.push * 100).toFixed(0)}% safety ${(r.decision?.safety * 100).toFixed(0)}%`,
      `stt ${r.ms?.stt}ms prism ${r.ms?.prism}ms | "${r.transcript}"`,
    );
  }
}
main();
