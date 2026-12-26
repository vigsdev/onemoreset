import { speechToText } from "@/lib/sarvam/stt";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { mentionsMeal, type MealResult } from "@/lib/meal/types";
import { parseMeal, toItems, type Parsed } from "@/lib/meal/parse";

/** Food words Saaras should expect (helps Tanglish/Hinglish like "rendu idli, konjam sambar"). */
const KEYTERMS = [
  "idli", "dosa", "sambar", "chutney", "rasam", "curd rice", "pongal", "upma", "vada", "chapati", "roti",
  "paratha", "poori", "dal", "rajma", "chole", "paneer", "biryani", "poha", "sundal", "ragi", "egg", "omelette",
  "chicken", "fish", "milk", "curd", "tea", "coffee", "banana",
];

// The user says what they ate, in any mix of their language and English.
// Saaras writes it down, Sarvam 105B turns it into food items with estimated calories and protein,
// and transliterate fills in the user's script when the food name came back in English letters.
export async function POST(request: Request) {
  const form = await request.formData();
  const audio = form.get("audio");
  const typed = String(form.get("text") ?? "").trim();
  const lang = String(form.get("lang") ?? "ta-IN") as LangCode;
  const hour = Number(form.get("hour") ?? new Date().getHours());
  if (!(lang in LANGUAGES) || (!(audio instanceof Blob) && !typed)) {
    return Response.json({ error: "audio or text, and a supported lang, are required" }, { status: 400 });
  }

  const t0 = Date.now();
  let transcript = typed;
  if (!transcript && audio instanceof Blob) {
    try {
      const clip = new Blob([await audio.arrayBuffer()], { type: audio.type.split(";")[0] || "audio/webm" });
      const r = await speechToText({ audio: clip, filename: (audio as File).name || "meal.webm", lang, mode: "codemix", keyterms: KEYTERMS });
      transcript = r.transcript.trim();
    } catch (e) {
      console.error("Saaras (meal) failed:", (e as Error).message);
      return Response.json({ error: "speech-to-text failed" }, { status: 502 });
    }
  }
  const t1 = Date.now();
  const empty: MealResult = { transcript, items: [], note: "", ms: { stt: t1 - t0, parse: 0, transliterate: 0 } };
  if (!transcript) return Response.json(empty);

  let parsed: Parsed;
  try {
    parsed = await parseMeal(transcript, lang, hour);
  } catch (e) {
    console.error("105B (meal) failed:", (e as Error).message);
    return Response.json({ ...empty, note: "Couldn't read that meal. Try again?" }, { status: 502 });
  }
  const t2 = Date.now();

  // No meal word said: the clock decides (the model tends to call roti and dal "lunch" at 9 AM).
  const items = await toItems(parsed, lang, hour, mentionsMeal(transcript));

  const result: MealResult = { transcript, items, note: parsed.note ?? "", ms: { stt: t1 - t0, parse: t2 - t1, transliterate: Date.now() - t2 } };
  console.log(`[meal] ${lang}: "${transcript}" → ${items.map(i => `${i.quantity} ${i.name} (${i.native})`).join(", ") || "nothing"} | ${JSON.stringify(result.ms)}`);
  return Response.json(result);
}
