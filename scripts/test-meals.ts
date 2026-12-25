// Makes spoken meals with Bulbul and sends them through /api/meal, to check Saaras + 105B + transliterate end to end.
import { textToSpeech } from "../lib/sarvam/tts";
import type { LangCode } from "../lib/sarvam/languages";
import type { MealResult } from "../lib/meal/types";

const BASE = process.env.OMS_URL ?? "http://localhost:3001";
// [app language, spoken meal, foods we expect to see]
const CASES: [LangCode, string, string[]][] = [
  ["ta-IN", "ரெண்டு இட்லி, சாம்பார், ஒரு டம்ளர் பால்.", ["idli", "sambar", "milk"]],
  ["ta-IN", "Rendu dosa, konjam chutney, oru coffee.", ["dosa", "chutney", "coffee"]],
  ["ta-IN", "நேத்து ராத்திரி மூணு சப்பாத்தி, சிக்கன் கறி சாப்பிட்டேன்.", ["chapati", "chicken"]],
  ["hi-IN", "दो रोटी, दाल और एक कटोरी दही।", ["roti", "dal", "curd"]],
  ["en-IN", "Breakfast was two eggs and a banana, lunch was curd rice.", ["egg", "banana", "curd rice"]],
];

async function main() {
  let pass = 0;
  for (const [lang, text, expected] of CASES) {
    const audio = await textToSpeech({ text, lang, speaker: lang === "ta-IN" ? "arun_ta_customer" : undefined });
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(audio)], { type: "audio/mpeg" }), "meal.mp3");
    form.append("lang", lang);
    form.append("hour", "9");
    const r = (await (await fetch(`${BASE}/api/meal`, { method: "POST", body: form })).json()) as MealResult;
    const names = r.items.map(i => i.name).join(" ");
    const ok = expected.every(e => names.includes(e));
    pass += Number(ok);
    console.log(`${ok ? "✓" : "✗"} ${lang} "${r.transcript}"  stt ${r.ms.stt} ms · 105B ${r.ms.parse} ms`);
    for (const i of r.items) console.log(`    ${i.quantity} ${i.unit} ${i.native} · ${i.name} — ${i.protein} g, ${i.kcal} kcal, ${i.meal}${i.daysAgo ? ", yesterday" : ""}`);
  }
  console.log(`\n${pass}/${CASES.length} meals understood`);
}
main();
