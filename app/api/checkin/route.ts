import { speechToText } from "@/lib/sarvam/stt";
import { SOUTH_STYLE } from "@/lib/coach/style";
import { decide } from "@/lib/sarvam/prism";
import { chat, CHAT_FAST } from "@/lib/sarvam/chat";
import { textToSpeech } from "@/lib/sarvam/tts";
import { transliterate } from "@/lib/sarvam/translate";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { EX, type Exercise } from "@/lib/exercises";
import { buildSession, type Minutes } from "@/lib/progress/session";
import { sessionFact } from "@/lib/coach/session-fact";
import type { AgeBand, Why } from "@/lib/progress/profile";
import { adjustTarget, FEELINGS, FEELING_MEANING, type Adjusted, type Feeling } from "@/lib/progress/checkin";

// The daily check-in. Anna asks "how are you today?".
// Saaras writes down the answer, Prism reads how they feel (and checks for pain), code picks today's
// number, and 105B says what changes and why, with one small everyday tip when the facts call for it.

export type CheckInContext = {
  name: string | null;
  exercise: Exercise;
  base: number;
  goal: number;
  day: number;
  days: number;
  yesterday: number;
  daysSinceLast: number | null;
  streak: number;
  proteinYesterday: number | null;
  proteinGoal: number | null;
  hour: number;
  /** Done earlier today, and who they are: to build today's session after the check-in changes the target. */
  doneToday?: number;
  who?: { age: AgeBand; why: Why; minutes?: Minutes };
};
export type CheckInResponse = { transcript: string; feeling: Feeling; adjusted: Adjusted; text: string; audio: string | null };

const KEYTERMS = ["tired", "sore", "pain", "fine", "good", "great", "busy", "okay"];
const NAME = Object.fromEntries(Object.entries(EX).map(([k, v]) => [k, v.en])) as Record<Exercise, string>;

const STYLE: Record<LangCode, string> = {
  "ta-IN":
    "Write in Tamil script, spoken Chennai Tamil, respectful plural (நீங்க). Write English words like squats, set in Tamil script. Style example (not content): 'பரவாயில்ல, இன்னைக்கு கொஞ்சம் லேசா பண்ணலாம்.'",
  "hi-IN":
    "Write in Devanagari, everyday spoken Hindi, respectful (आप). You are their भैया, so never call them भैया. Style example (not content): 'कोई बात नहीं, आज थोड़ा हल्का करते हैं।'",
  "en-IN": "Write in simple Indian English. Style example (not content): 'No problem, we'll keep it light today.'",
  ...SOUTH_STYLE,
};

const CHANGE: Record<Adjusted["why"], string> = {
  same: "Today's target stays the same.",
  up: "They feel great, so today's target goes up a little.",
  easy: "Today's target is lighter so the body can recover.",
  back_easy: "They have been away a few days, so today starts a little lighter to ease back in.",
  quick: "They are short on time, so today is 1 quick set.",
  rest: "No workout today. Instead: a slow 10-minute walk if it feels okay, then come back and tell you. If they have a fever or the pain is bad, just rest; if it lasts, see a doctor.",
};

function facts(c: CheckInContext, feeling: Feeling, said: string, a: Adjusted) {
  const ex = NAME[c.exercise];
  const f = [
    c.name ? `Their name, write it exactly like this: ${c.name}.` : "",
    said ? `You asked how they are today. They said: "${said}".` : `You asked how they are today. They picked: ${feeling}.`,
    `How they feel: ${FEELING_MEANING[feeling]}.`,
    CHANGE[a.why],
    a.rest ? "" : a.target !== c.base ? `Today's target: ${a.target} ${ex} (the plan said ${c.base}).` : `Today's target: ${a.target} ${ex}.`,
    a.rest || !c.who ? "" : sessionFact(buildSession(c.who, c.exercise, Math.max(0, a.target - (c.doneToday ?? 0)), feeling)),
    c.yesterday ? `Yesterday they did ${c.yesterday} ${ex}.` : "",
    c.daysSinceLast !== null && c.daysSinceLast >= 3 ? `Their last workout was ${c.daysSinceLast} days ago.` : "",
    c.proteinGoal && c.proteinYesterday !== null && c.proteinYesterday < c.proteinGoal * 0.7
      ? `Yesterday they ate about ${c.proteinYesterday} g protein; their target is ${c.proteinGoal} g.`
      : "",
    c.hour >= 21 ? "It is late at night." : c.hour < 9 ? "It is early morning." : "",
  ];
  return f.filter(Boolean).join("\n");
}

const numbersOk = (line: string, known: string) => {
  const allowed = new Set(known.match(/\d+/g) ?? []);
  return (line.match(/\d+/g) ?? []).every(n => allowed.has(n));
};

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

async function writeLine(lang: LangCode, known: string, feeling: Feeling) {
  const rules = [
    "You are 'anna', a warm older-brother workout coach. You asked how they are today and they answered. Kind, never shaming.",
    STYLE[lang],
    "Write what you say back out loud: 2 short sentences, at most 26 words in total. First react to how they feel in a few words, then say what today looks like. If today's workout has a warm-up or a finisher, name them briefly in order with the main exercise, so they know the whole plan for today.",
    feeling === "sore" ? "Add in a few words: if it feels sharp, stop and rest." : "",
    feeling === "pain"
      ? "They mentioned pain or feeling unwell: no workout today, be gentle. Ask them to take a slow 10-minute walk if they can, and come back and tell you."
      : "If one of the facts calls for it (low protein yesterday, late night, back after days away), add one small everyday tip, like a protein food (dal, egg, curd, sundal), water or sleep. Otherwise no tip.",
    "Use ONLY the facts given. Never invent numbers, foods eaten or health claims. Write numbers as digits.",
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
    // Hindi takes more words (particles) for the same length of speech.
    const short = firstSentences(line, lang === "hi-IN" ? 36 : 30);
    if (short && numbersOk(short, known)) return short;
    console.warn("checkin: rejected line:", line);
  }
  return "";
}

async function hear(audio: Blob, lang: LangCode) {
  const clip = new Blob([await audio.arrayBuffer()], { type: audio.type.split(";")[0] || "audio/webm" });
  const r = await speechToText({ audio: clip, filename: (audio as File).name || "checkin.webm", lang, mode: "codemix", keyterms: KEYTERMS });
  return r.transcript.trim();
}

async function read(said: string): Promise<Feeling> {
  const a = await decide(
    { coach_question: "How are you feeling today? How is your body?", user_said: said, context: "Home workout coach for beginners, including older adults. Safety first." },
    {
      feeling: { type: "choice", instructions: "How does the user say they feel today?", criteria: FEELING_MEANING },
      pain: {
        type: "noul",
        instructions:
          "Do they describe strong or sharp pain, joint pain (knee, back, ankle), an injury, or feeling sick, feverish or dizzy? A mild muscle ache after a workout ('a little pain in my legs from yesterday') is NOT this.",
      },
    },
  );
  // Safety first: a clear pain signal wins over the chosen feeling.
  if (a.pain.type === "noul" && a.pain.noul >= 0.7) return "pain";
  return a.feeling.type === "choice" && (FEELINGS as readonly string[]).includes(a.feeling.choice) ? (a.feeling.choice as Feeling) : "okay";
}

export async function POST(request: Request) {
  const form = await request.formData();
  const lang = String(form.get("lang") ?? "ta-IN") as LangCode;
  const audio = form.get("audio");
  const picked = String(form.get("feeling") ?? "");
  let ctx: CheckInContext;
  try {
    ctx = JSON.parse(String(form.get("context")));
  } catch {
    return Response.json({ error: "context is required" }, { status: 400 });
  }
  if (!(lang in LANGUAGES)) return Response.json({ error: "unsupported lang" }, { status: 400 });

  let transcript = String(form.get("text") ?? "").slice(0, 300).trim();
  try {
    if (audio instanceof Blob) transcript = await hear(audio, lang);
  } catch (e) {
    console.error("checkin: Saaras failed:", (e as Error).message);
    return Response.json({ error: "speech-to-text failed" }, { status: 502 });
  }
  if (!transcript && !(FEELINGS as readonly string[]).includes(picked)) {
    return Response.json({ error: "nothing heard", transcript }, { status: 422 });
  }

  let feeling: Feeling = (FEELINGS as readonly string[]).includes(picked) ? (picked as Feeling) : "okay";
  if (transcript && !picked) {
    try {
      feeling = await read(transcript);
    } catch (e) {
      console.error("checkin: Prism failed:", (e as Error).message);
    }
  }
  const base = Math.max(0, Math.round(ctx.base)), goal = Math.max(base, Math.round(ctx.goal));
  const adjusted = adjustTarget(feeling, base, goal, ctx.daysSinceLast);

  let text = "", spoken: string | null = null;
  try {
    let name = String(ctx.name ?? "").slice(0, 40).trim();
    if (name && lang !== "en-IN" && /^[\x00-\x7F]+$/.test(name)) name = await transliterate({ input: name, from: "en-IN", to: lang }).catch(() => name);
    text = await writeLine(lang, facts({ ...ctx, name: name || null }, feeling, transcript, adjusted), feeling);
    if (text) {
      const mp3 = await textToSpeech({ text, lang, speaker: DEFAULT_VOICE[lang], pace: 1.05 });
      spoken = `data:audio/mpeg;base64,${mp3.toString("base64")}`;
    }
  } catch (e) {
    // The plan still changes without anna's line; the card shows the new number.
    console.error("checkin: line failed:", (e as Error).message);
  }
  console.log(`[checkin] ${lang} "${transcript}" → ${feeling}, ${base} → ${adjusted.target}: ${text}`);
  return Response.json({ transcript, feeling, adjusted, text, audio: spoken } satisfies CheckInResponse);
}
