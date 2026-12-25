import { speechToText } from "@/lib/sarvam/stt";
import { chat, CHAT_SMART } from "@/lib/sarvam/chat";
import { transliterate } from "@/lib/sarvam/translate";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { MEALS, mealForHour, mentionsMeal, type MealItem, type MealName, type MealResult } from "@/lib/meal/types";

/** Food words Saaras should expect (helps Tanglish/Hinglish like "rendu idli, konjam sambar"). */
const KEYTERMS = [
  "idli", "dosa", "sambar", "chutney", "rasam", "curd rice", "pongal", "upma", "vada", "chapati", "roti",
  "paratha", "poori", "dal", "rajma", "chole", "paneer", "biryani", "poha", "sundal", "ragi", "egg", "omelette",
  "chicken", "fish", "milk", "curd", "tea", "coffee", "banana",
];

/** Typical Indian portions, so estimates are grounded. Numbers are approximate on purpose. */
const PORTIONS = `idli 1 piece 58 kcal 2 g protein; plain dosa 1 piece 133 kcal 3 g; masala dosa 1 piece 250 kcal 5 g;
vada 1 piece 135 kcal 4 g; pongal 1 plate 300 kcal 8 g; upma 1 plate 250 kcal 6 g; poha 1 plate 250 kcal 5 g;
chapati or roti 1 piece 104 kcal 3 g; paratha 1 piece 200 kcal 5 g; poori 1 piece 100 kcal 2 g; bread or toast 1 slice 75 kcal 3 g;
cooked rice 1 cup 200 kcal 4 g; curd rice 1 plate 300 kcal 8 g; biryani 1 plate 450 kcal 18 g;
sambar 1 bowl 130 kcal 6 g; dal 1 bowl 150 kcal 9 g; rasam 1 bowl 60 kcal 2 g; rajma 1 bowl 210 kcal 13 g;
chole 1 bowl 240 kcal 12 g; vegetable curry or poriyal 1 bowl 120 kcal 3 g; coconut chutney 2 tbsp 70 kcal 1 g;
paneer 100 g 265 kcal 18 g; chicken curry 1 bowl 250 kcal 25 g; fish curry 1 bowl 220 kcal 22 g;
boiled egg 1 piece 78 kcal 6 g; omelette (2 eggs) 180 kcal 12 g; sundal 1 cup 160 kcal 9 g;
curd 1 bowl 100 kcal 6 g; milk 1 glass 150 kcal 8 g; tea with milk 1 cup 70 kcal 2 g; filter coffee 1 cup 80 kcal 2 g;
banana 1 piece 105 kcal 1 g; apple 1 piece 95 kcal 0 g.`;

type Parsed = {
  items: { name: string; native: string; quantity: number; unit: string; kcal: number; protein: number; meal: string; day: string }[];
  note?: string;
};

const isLatin = (s: string) => /^[\x00-\x7F\s]*$/.test(s);

function prompt(lang: LangCode, hour: number) {
  const script = lang === "en-IN" ? "English (same as name)" : `${LANGUAGES[lang].label} script, the food name only, no numbers or quantity words`;
  return (
    "You turn what an Indian user says they ate into a food log. They may mix Tamil, Hindi and English.\n" +
    'Return ONLY JSON, nothing else: {"items":[{"name":"the food as the user named it, in English letters, lowercase (roti, chapati, toast, idli)",' +
    `"native":"the food in ${script}",` +
    '"quantity":number,"unit":"piece|bowl|glass|cup|plate|slice|tbsp|serving","kcal":number,"protein":number,' +
    '"meal":"breakfast|lunch|snack|dinner","day":"today|yesterday"}],"note":""}\n' +
    "List each food once; quantity 1 if not said. \"Two eggs\" is 2 boiled eggs unless they say omelette. kcal and protein (grams) are totals for the whole quantity, " +
    "estimated from these typical portions (use similar foods for anything not listed):\n" + PORTIONS + "\n" +
    `The meal is "${mealForHour(hour)}" unless they name a meal word (breakfast, lunch, dinner, tiffin, night). "Night", "raathiri", "raat" mean dinner. ` +
    'day is "yesterday" only if they say yesterday (nethu, kal raat). Never invent foods. ' +
    "If they mention no food, return no items and a short English note."
  );
}

async function parseMeal(transcript: string, lang: LangCode, hour: number): Promise<Parsed> {
  // Plain JSON with reasoning off: strict json_schema mode returned broken or empty output,
  // and "low" reasoning sometimes spent the whole budget thinking and returned nothing.
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await chat({
      model: CHAT_SMART,
      reasoningEffort: "none",
      temperature: 0.1,
      maxTokens: 900,
      messages: [
        { role: "system", content: prompt(lang, hour) },
        { role: "user", content: transcript },
      ],
    });
    try {
      const p = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "") as Parsed;
      if (Array.isArray(p.items)) return p;
    } catch {
      /* retry once */
    }
  }
  throw new Error("no valid JSON from the model");
}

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
  const saidMeal = mentionsMeal(transcript);
  const items: MealItem[] = await Promise.all(
    parsed.items.slice(0, 12).map(async (it) => {
      // "two eggs" → "eggs": the quantity has its own field.
      const name = String(it.name ?? "").trim().toLowerCase().replace(/^(\d+|one|two|three|four|five|six|a|an)\s+/, "") || "food";
      let native = lang === "en-IN" ? name : String(it.native ?? "").trim() || name;
      if (lang !== "en-IN" && isLatin(native)) {
        native = await transliterate({ input: native, from: "en-IN", to: lang }).catch(() => native);
      }
      const n = (x: unknown) => (Number.isFinite(Number(x)) ? Math.max(0, Number(x)) : 0);
      return {
        name,
        native,
        quantity: n(it.quantity) || 1,
        unit: String(it.unit ?? "serving"),
        kcal: Math.round(n(it.kcal)),
        protein: Math.round(n(it.protein) * 10) / 10,
        meal: saidMeal && (MEALS as readonly string[]).includes(it.meal) ? (it.meal as MealName) : mealForHour(hour),
        daysAgo: it.day === "yesterday" ? 1 : 0,
      };
    }),
  );

  const result: MealResult = { transcript, items, note: parsed.note ?? "", ms: { stt: t1 - t0, parse: t2 - t1, transliterate: Date.now() - t2 } };
  console.log(`[meal] ${lang}: "${transcript}" → ${items.map(i => `${i.quantity} ${i.name} (${i.native})`).join(", ") || "nothing"} | ${JSON.stringify(result.ms)}`);
  return Response.json(result);
}
