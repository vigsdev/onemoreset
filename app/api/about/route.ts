import { speechToText } from "@/lib/sarvam/stt";
import { chat, CHAT_SMART } from "@/lib/sarvam/chat";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { AGES, WHYS, type AgeBand, type Why } from "@/lib/progress/profile";
import { MINUTES, type Minutes } from "@/lib/progress/session";

export type AboutFields = {
  name: string | null;
  age: AgeBand | null;
  why: Why | null;
  minutes: Minutes | null;
  weightKg: number | null;
};
export type AboutResponse = { transcript: string; fields: AboutFields; ms: { stt: number; read: number } };

const FIELDS = `Reply with JSON only, exactly these keys:
{"name": their first name as they said it, in the script they would write it, or null,
 "age_years": age in years if they said a number, or null,
 "age_band": one of ${AGES.map(a => `"${a}"`).join(", ")} from the number or words like "retired", or null,
 "why": one of ${WHYS.map(w => `"${w}"`).join(", ")} (joints = knee or back pain; start = no clear reason), or null,
 "minutes": minutes a day they have as a number ("half an hour" = 30), or null,
 "weight_kg": body weight in kg if they said it, or null}`;

type Raw = { name: string | null; age_years: number | null; age_band: AgeBand | null; why: Why | null; minutes: number | null; weight_kg: number | null };

const band = (y: number): AgeBand => (y < 30 ? "under30" : y < 40 ? "30s" : y < 50 ? "40s" : y < 60 ? "50s" : "60plus");
/** The nearest daily length the plan offers. */
const nearest = (m: number): Minutes => MINUTES.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));

/** Turns the model's reading into profile fields, dropping anything out of range. */
export function toFields(r: Raw): AboutFields {
  const age = r.age_years && r.age_years >= 10 && r.age_years <= 100 ? band(r.age_years) : AGES.includes(r.age_band as AgeBand) ? r.age_band : null;
  return {
    name: r.name?.trim().slice(0, 30) || null,
    age,
    why: WHYS.includes(r.why as Why) ? r.why : null,
    minutes: r.minutes && r.minutes > 0 && r.minutes <= 120 ? nearest(r.minutes) : null,
    weightKg: r.weight_kg && r.weight_kg >= 30 && r.weight_kg <= 200 ? r.weight_kg : null,
  };
}

// Setup by voice: anna asks "tell me about you", the user answers in one go.
// Saaras writes down what they said, then Sarvam 105B picks out name, age, reason and minutes.
export async function POST(request: Request) {
  const form = await request.formData();
  const audio = form.get("audio");
  const lang = String(form.get("lang") ?? "ta-IN") as LangCode;
  if (!(audio instanceof Blob) || !(lang in LANGUAGES)) {
    return Response.json({ error: "audio and a supported lang are required" }, { status: 400 });
  }

  const t0 = Date.now();
  let transcript = "";
  try {
    const clip = new Blob([await audio.arrayBuffer()], { type: audio.type.split(";")[0] || "audio/webm" });
    const res = await speechToText({ audio: clip, filename: (audio as File).name || "about.webm", lang, mode: "codemix" });
    transcript = res.transcript.trim();
  } catch (e) {
    console.error("[about] Saaras failed:", (e as Error).message);
    return Response.json({ error: "speech-to-text failed" }, { status: 502 });
  }
  const t1 = Date.now();
  if (!transcript) return Response.json({ error: "nothing heard" }, { status: 422 });

  try {
    // Plain JSON with reasoning off: strict json_schema mode returns placeholder values on 105B.
    const text = await chat({
      model: CHAT_SMART,
      reasoningEffort: "none",
      temperature: 0.1,
      maxTokens: 300,
      messages: [
        {
          role: "system",
          content:
            "A fitness coach asked a new user: 'Tell me about you: your name, your age, and how many minutes you have each day.' " +
            `They answered out loud in ${LANGUAGES[lang].english}, maybe mixed with English. Read their answer. ` +
            "Only use what they actually said. Never guess a name, age or number they did not say: use null.\n" +
            FIELDS,
        },
        { role: "user", content: transcript },
      ],
    });
    const raw = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "") as Raw;
    const fields = toFields(raw);
    console.log(`[about] ${lang}: "${transcript}" →`, fields);
    const body: AboutResponse = { transcript, fields, ms: { stt: t1 - t0, read: Date.now() - t1 } };
    return Response.json(body);
  } catch (e) {
    console.error("[about] 105B failed:", (e as Error).message);
    return Response.json({ error: "could not read the answer" }, { status: 502 });
  }
}
