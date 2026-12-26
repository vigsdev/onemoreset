import { EX, type Exercise } from "@/lib/exercises";
import { SOUTH_STYLE } from "@/lib/coach/style";
import { chat, CHAT_FAST } from "@/lib/sarvam/chat";
import { textToSpeech } from "@/lib/sarvam/tts";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { transliterate } from "@/lib/sarvam/translate";
import type { Summary } from "@/lib/progress/plan";
import type { Block } from "@/lib/progress/session";
import { cleanSession, sessionFact } from "@/lib/coach/session-fact";

// "Anna remembers you": Sarvam 105B writes one personal line from the user's history,
// and Bulbul speaks it in the anna's voice. Used when a workout starts and when it ends.

export type GreetRequest = {
  lang: LangCode;
  moment: "start" | "finish";
  summary: Summary;
  /** Only for "finish": what was done in this workout. */
  workout?: { totalReps: number; sets: number; formScore: number; bonusSets: number };
  /** The exercise this workout is, when it isn't the plan's main one (a warm-up or finisher). */
  exercise?: Exercise;
  /** Today's session and which block this workout is. */
  session?: { blocks: Block[]; index: number };
};
export type GreetResponse = { text: string; audio: string; ms: { chat: number; tts: number } };

const PERSONA: Record<LangCode, string> = {
  "ta-IN":
    "Write in Tamil script, spoken Chennai Tamil, respectful plural (நீங்க, பண்ணீங்க). Write English words in Tamil script like the examples. Example of the style (not content to copy): 'சூப்பர், வந்துட்டீங்க! இன்னைக்கு கொஞ்சம் ஸ்ட்ராங்கா பண்ணலாம்.' 'நோ ப்ராப்ளம். கொஞ்சம் மூச்சு வாங்கிட்டு அப்புறம் பாப்போம்.'",
  "hi-IN":
    "Write in Devanagari, everyday spoken Hindi, respectful (आप, कीजिए). You are their भैया, so never call them भैया. Example of the style (not content to copy): 'बढ़िया, आप आ गए! आज थोड़ा और ज़ोर लगाते हैं।' 'कोई बात नहीं। थोड़ा आराम कर लीजिए, फिर देखते हैं।'",
  "en-IN": "Write in simple Indian English. Example of the style (not content to copy): 'Great, you're here! Let's push a little harder today.' 'No problem. Take a breather, then we'll see.'",
  ...SOUTH_STYLE,
};

const EXERCISE_NAME = Object.fromEntries(Object.entries(EX).map(([k, v]) => [k, v.en])) as Record<Exercise, string>;

function facts(r: GreetRequest) {
  const s = r.summary;
  const now = r.session?.blocks[r.session.index];
  const doing = r.exercise ?? s.exercise;
  const f: string[] = [`Exercise right now: ${EXERCISE_NAME[doing]}.`];
  if (r.session && now) {
    f.push(sessionFact(r.session.blocks));
    const after = r.session.blocks.slice(r.session.index + 1).map(b => EXERCISE_NAME[b.exercise]);
    if (r.moment === "start")
      f.push(
        now.role === "warmup"
          ? `Right now is the warm-up: ${now.sets * now.reps} ${EXERCISE_NAME[now.exercise]}. After it: ${after.join(", then ")}.`
          : now.role === "finisher"
            ? `Right now is the finisher: ${now.sets * now.reps} ${EXERCISE_NAME[now.exercise]}.${after.length ? ` After it: ${after.join(", then ")}.` : " It is the last part of today."}`
            : `Right now is their main exercise.${after.length ? ` After it: ${after.join(", then ")} to finish.` : ""}`,
      );
    else if (!after.length) f.push("That was the last part of today's session: the whole session is done.");
  }
  // Goal and target facts are about the main exercise: leave them out while a warm-up or finisher starts.
  const aboutMain = !(r.moment === "start" && now && now.role !== "main");
  if (s.name) f.push(`Their name is ${s.name}. You may use it once, naturally.`);
  if (s.totalWorkouts === 0 && r.moment === "start") f.push("This is their very first workout with you.");
  const name = EXERCISE_NAME[s.exercise];
  // Relative days only: the model doesn't know today's date, so a raw date makes it guess ("back after 2 days").
  if (r.moment === "start" && s.workoutsToday > 0)
    f.push(`They already did ${s.doneToday} ${name} earlier today. This is another session today, not a return after a break.`);
  if (s.yesterday) f.push(`Yesterday they did ${s.yesterday} ${name}.`);
  else if (s.daysSinceLast !== null && s.daysSinceLast >= 2) f.push(`Their last ${name} workout was ${s.daysSinceLast} days ago.`);
  if (s.streak >= 2) f.push(`They are on a ${s.streak}-day streak.`);
  if (s.checkin && r.moment === "start") {
    const how: Record<string, string> = {
      great: "they feel great",
      okay: "they feel okay",
      tired: "they are tired, so today is lighter",
      sore: "their muscles are a bit sore, so today is lighter",
      busy: "they are short on time, so today is one quick set",
      pain: "they had some pain, but chose to work out anyway: keep it gentle",
    };
    f.push(`Earlier today they told you ${how[s.checkin.feeling]}.`);
  }
  if (s.promisedToday && r.moment === "start") f.push("Yesterday they promised you they would come back today, and they kept the promise.");
  if (s.challenge && aboutMain) {
    const c = s.challenge;
    const bonusStart = r.moment === "start" && s.doneToday >= c.target;
    if (!bonusStart)
      f.push(
        `Their final goal, to reach on day ${c.days}: ${c.goal} ${EXERCISE_NAME[s.exercise]} in one day. They have not reached it yet. Today is day ${Math.min(c.day, c.days)} of ${c.days}.`,
      );
    if (bonusStart)
      // Fewer numbers here: with target, done and goal all present, the model mixed them up ("do 15 more").
      f.push(`They already hit today's target earlier today. This session is a bonus on top, nothing more is required today.`);
    else f.push(s.doneToday > 0 ? `Today's target: ${c.target}. Done so far today: ${s.doneToday}.` : `Today's target: ${c.target}.`);
  }
  if (r.moment === "finish" && r.workout) {
    const w = r.workout;
    if (s.workoutsToday > 1) f.push(`This was session ${s.workoutsToday} today.`);
    f.push(`They just finished: ${w.totalReps} ${EXERCISE_NAME[doing]} in ${w.sets} sets, form score ${w.formScore} out of 100.`);
    if (w.bonusSets) f.push(`They did ${w.bonusSets} extra set(s) beyond the plan when you asked "one more set?".`);
    if (s.yesterday && s.doneToday > s.yesterday) f.push(`That is ${s.doneToday - s.yesterday} more than yesterday.`);
    if (s.challenge) {
      const total = s.doneToday;
      const t = s.challenge.target;
      f.push(total >= t ? `They hit today's target (${total} of ${t}).` : `Today's total is ${total} of the ${t} target, ${t - total} to go.`);
      if (total < s.challenge.goal) f.push(`${s.challenge.goal - total} more than today's total would reach the goal.`);
    }
  }
  return f.join("\n");
}

/** Numbers the line uses must come from the facts, so the anna never makes up stats. */
function numbersOk(line: string, known: string) {
  const allowed = new Set(known.match(/\d+/g) ?? []);
  return (line.match(/\d+/g) ?? []).every(n => allowed.has(n));
}

async function writeLine(r: GreetRequest, known: string) {
  const rules = [
    "You are 'anna', a warm older-brother workout coach in a home fitness app. Encouraging, a little playful, never shaming.",
    PERSONA[r.lang],
    r.moment === "start"
      ? "Write a spoken greeting for the START of the workout, before any reps: 1 or 2 short sentences, at most 14 words in total. Pick the one or two most motivating facts. The workout has not happened yet, so never say it is done or complete."
      : "Write a spoken wrap-up for the end of the workout: 1 or 2 short sentences, at most 16 words in total. React to today compared with before, or progress to the goal. Do not say the workout is complete: another line already says that.",
    "Use ONLY the facts given. If a fact is not given (a target, a goal, the time of day), do not mention it. Never invent numbers. Write numbers as digits.",
    "Never make body or health claims (muscles worked, calories, benefits). Never copy the style example: write a new line from these facts.",
    r.session && r.moment === "start" ? "If a session is given, say what they are doing right now and, in a few words, what comes after." : "",
    "Do not start with a greeting word like hello or good morning.",
    "Reply with the line only: no quotes, no emoji, no explanation.",
  ].join("\n");
  for (const temperature of [0.6, 0.3]) {
    const line = (
      await chat({
        model: CHAT_FAST,
        temperature,
        maxTokens: 100,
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
    if (line && numbersOk(line, known) && line.split(/\s+/).length <= 22) return line;
    console.warn("greet: rejected line:", line);
  }
  return "";
}

export async function POST(request: Request) {
  const r = (await request.json()) as GreetRequest;
  r.session = r.session && Number.isInteger(r.session.index) ? { blocks: cleanSession(r.session.blocks) ?? [], index: r.session.index } : undefined;
  if (r.session && !r.session.blocks[r.session.index]) r.session = undefined;
  if (r.exercise && !(r.exercise in EX)) r.exercise = undefined;
  if (!(r.lang in LANGUAGES)) return Response.json({ error: "unsupported lang" }, { status: 400 });
  const t0 = Date.now();
  try {
    // Names typed in English letters: Mayura spells them in the user's script, so 105B doesn't guess.
    const name = r.summary?.name?.slice(0, 40).trim();
    if (name && r.lang !== "en-IN" && /^[\x00-\x7F]+$/.test(name))
      r.summary.name = await transliterate({ input: name, from: "en-IN", to: r.lang }).catch(() => name);
    const known = facts(r);
    const text = await writeLine(r, known);
    if (!text) throw new Error("empty line");
    const t1 = Date.now();
    const audio = await textToSpeech({ text, lang: r.lang, speaker: DEFAULT_VOICE[r.lang], pace: 1.05 });
    const res: GreetResponse = {
      text,
      audio: `data:audio/mpeg;base64,${audio.toString("base64")}`,
      ms: { chat: t1 - t0, tts: Date.now() - t1 },
    };
    return Response.json(res);
  } catch (e) {
    console.error("greet failed:", (e as Error).message);
    return Response.json({ error: "greet failed" }, { status: 502 });
  }
}
