import { chat, CHAT_FAST } from "@/lib/sarvam/chat";
import { textToSpeech } from "@/lib/sarvam/tts";
import { transliterate } from "@/lib/sarvam/translate";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { EX, type Exercise } from "@/lib/exercises";
import { sessionMinutes, type Block } from "@/lib/progress/session";
import { AGE_LABEL, WHY_LABEL, type AgeBand, type SuggestedPlan, type Why } from "@/lib/progress/profile";

// The anna explains the user's new plan: Sarvam 105B writes it from the plan's real numbers,
// Bulbul speaks it. The plan itself is computed (and clamped) in code; the model only explains it.

/** `session`: day 1's workout (warm-up, main, finisher), so anna can say what a day looks like. */
export type PlanRequest = { lang: LangCode; name: string; age: AgeBand; why: Why; tested?: number; plan: SuggestedPlan; session?: Block[] };
export type PlanResponse = { text: string; audio: string };

const STYLE: Record<LangCode, string> = {
  "ta-IN":
    "Write in Tamil script, spoken Chennai Tamil, respectful plural (நீங்க). Write English words like squats, plan, day in Tamil script. Style example (not content): 'சூப்பர்! இன்னைக்கு கொஞ்சமா ஆரம்பிச்சு, தினமும் கொஞ்சம் கூட்டலாம்.'",
  "hi-IN":
    "Write in Devanagari, everyday spoken Hindi, respectful (आप). You are their भैया, so never call them भैया. Style example (not content): 'बढ़िया! आज थोड़ा से शुरू करेंगे, फिर रोज़ थोड़ा बढ़ाएँगे।'",
  "en-IN": "Write in simple Indian English. Style example (not content): 'Great! We start small today and add a little every day.'",
};

const NAME = Object.fromEntries(Object.entries(EX).map(([k, v]) => [k, v.en])) as Record<Exercise, string>;

function facts(r: PlanRequest) {
  const p = r.plan;
  const f = [
    r.name ? `Their name, write it exactly like this: ${r.name}.` : "",
    `Age: ${AGE_LABEL[r.age]}. Why they want to work out: ${WHY_LABEL[r.why].toLowerCase()}.`,
    r.tested !== undefined ? `In a 30-second check just now they did ${r.tested} ${NAME[p.exercise]}.` : "",
    `Their plan: start with ${p.firstDay} ${NAME[p.exercise]} on day 1, and build up to ${p.goal} a day by day ${p.days}.`,
    p.proteinG ? `Daily protein target: ${p.proteinG} g.` : "",
    sessionFact(r.session),
  ];
  return f.filter(Boolean).join("\n");
}

function sessionFact(blocks?: Block[]) {
  if (!blocks || blocks.length < 2) return "";
  const part = (b: Block) =>
    b.role === "warmup"
      ? `a warm-up of ${b.sets * b.reps} ${NAME[b.exercise]}`
      : b.role === "main"
        ? `then their ${NAME[b.exercise]}`
        : `then ${b.sets * b.reps} ${NAME[b.exercise]} to finish`;
  return `Each day's workout takes about ${sessionMinutes(blocks)} minutes: ${blocks.map(part).join(", ")}.`;
}

const numbersOk = (line: string, known: string) => {
  const allowed = new Set(known.match(/\d+/g) ?? []);
  return (line.match(/\d+/g) ?? []).every(n => allowed.has(n));
};

/** The model often runs long. Keep whole sentences up to `maxWords`, so anna stays short without cutting mid-sentence. */
function firstSentences(line: string, maxWords: number) {
  const sentences = line.match(/[^.!?।]+[.!?।]*/g) ?? [];
  let out = "";
  for (const s of sentences) {
    const next = (out + " " + s.trim()).trim();
    if (next.split(/\s+/).length > maxWords) break;
    out = next;
  }
  return out;
}

async function writeLine(r: PlanRequest, known: string) {
  const rules = [
    "You are 'anna', a warm older-brother workout coach. You just made this person a plan. Encouraging, never shaming.",
    STYLE[r.lang],
    r.session && r.session.length > 1
      ? "Write what you say out loud to present the plan: 3 short sentences, at most 32 words in total. Use their name once if given. First say where they start and where they will reach. Then say what each day looks like: the warm-up, the main exercise, the finisher, and roughly how many minutes. Keep it natural, like telling a friend."
      : "Write what you say out loud to present the plan: 2 short sentences, at most 22 words in total. Use their name once if given. Say where they start and where they will reach, and tie it to why they are here.",
    r.tested !== undefined && r.tested < 10 ? "They did only a few in the check: reassure them in a few words." : "",
    "Use ONLY the facts given. Never invent numbers or health claims. Write numbers as digits.",
    "Reply with the line only: no quotes, no emoji.",
  ]
    .filter(Boolean)
    .join("\n");
  for (const temperature of [0.5, 0.2]) {
    const line = (
      await chat({
        model: CHAT_FAST,
        temperature,
        maxTokens: 140,
        reasoningEffort: "none",
        messages: [
          { role: "system", content: rules },
          { role: "user", content: known },
        ],
      })
    )
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .split("\n")[0]
      .trim();
    const cap = (r.session && r.session.length > 1 ? 36 : 26) + (r.lang === "hi-IN" ? 6 : 0);
    const short = firstSentences(line, cap);
    if (short && numbersOk(short, known)) return short;
    console.warn("plan: rejected line:", line);
  }
  return "";
}

export async function POST(request: Request) {
  const r = (await request.json()) as PlanRequest;
  r.session = Array.isArray(r.session) ? r.session.filter(b => b && b.exercise in EX).slice(0, 4) : undefined;
  if (!(r.lang in LANGUAGES) || !r.plan) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    r.name = String(r.name ?? "").slice(0, 40).trim();
    // Names typed in English letters: Mayura spells them in the user's script, so 105B doesn't guess ("Vignesh" → "விக்னேஷ்").
    if (r.name && r.lang !== "en-IN" && /^[\x00-\x7F]+$/.test(r.name))
      r.name = await transliterate({ input: r.name, from: "en-IN", to: r.lang }).catch(() => r.name);
    const text = await writeLine(r, facts(r));
    if (!text) throw new Error("empty line");
    const audio = await textToSpeech({ text, lang: r.lang, speaker: DEFAULT_VOICE[r.lang], pace: 1.05 });
    return Response.json({ text, audio: `data:audio/mpeg;base64,${audio.toString("base64")}` } satisfies PlanResponse);
  } catch (e) {
    console.error("plan failed:", (e as Error).message);
    return Response.json({ error: "plan failed" }, { status: 502 });
  }
}
