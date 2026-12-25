import { speechToText } from "@/lib/sarvam/stt";
import { decide, type PrismAnswer } from "@/lib/sarvam/prism";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { fallbackDecision, type DecideRequest } from "@/lib/workout/decide";
import { INTENTS, QUESTION_TEXT, TOMORROW_INTENTS, type Intent, type Question, type ReplyResult } from "@/lib/workout/reply";

/**
 * English words Saaras should expect in short answers. Native words are left out on purpose:
 * as hints they pull English replies toward them (an English "no" came back as "போதும்").
 */
const KEYTERMS = ["yes", "no", "okay", "sure", "one more", "done", "tomorrow"];

// The user answers "one more set?" out loud.
// Saaras transcribes it in the chosen language, then one Prism call reads the
// words together with the set's stats: what they meant, and whether one more set is still a good idea.
export async function POST(request: Request) {
  const form = await request.formData();
  const audio = form.get("audio");
  const lang = String(form.get("lang") ?? "ta-IN") as LangCode;
  const ctx = JSON.parse(String(form.get("context") ?? "{}")) as DecideRequest;
  const question: Question = form.get("question") === "tomorrow" ? "tomorrow" : "one_more";
  const intents = question === "tomorrow" ? TOMORROW_INTENTS : INTENTS;
  if (!(audio instanceof Blob) || !(lang in LANGUAGES)) {
    return Response.json({ error: "audio and a supported lang are required" }, { status: 400 });
  }

  const t0 = Date.now();
  let transcript = "";
  try {
    // Saaras only accepts plain MIME types ("audio/webm", not "audio/webm;codecs=opus").
    const clip = new Blob([await audio.arrayBuffer()], { type: audio.type.split(";")[0] || "audio/webm" });
    // Two passes in parallel: the chosen language (auto-detect mixes up short Tamil with Kannada),
    // and auto-detect, which wins when it is sure the user answered in English.
    const [inLang, auto] = await Promise.all([
      speechToText({ audio: clip, filename: (audio as File).name || "reply.webm", lang, mode: "codemix", keyterms: KEYTERMS }),
      lang === "en-IN"
        ? null
        : speechToText({ audio: clip, filename: (audio as File).name || "reply.webm", lang: "unknown", keyterms: KEYTERMS }).catch(() => null),
    ]);
    const english = auto?.language_code === "en-IN" && (auto.language_probability ?? 0) >= 0.85 && auto.transcript.trim();
    transcript = (english ? auto.transcript : inLang.transcript).trim();
    console.log(
      `[reply] ${lang} ${question}: "${inLang.transcript}"` +
        (auto ? ` | auto ${auto.language_code} ${auto.language_probability?.toFixed(2)}: "${auto.transcript}"` : "") +
        ` → using "${transcript}"`,
    );
  } catch (e) {
    console.error("Saaras failed:", (e as Error).message);
    return Response.json({ error: "speech-to-text failed" }, { status: 502 });
  }
  const t1 = Date.now();

  if (!transcript) {
    const result: ReplyResult = {
      transcript,
      intent: "unclear",
      intentConfidence: 1,
      decision: { ...fallbackDecision(ctx), ms: 0 },
      ms: { stt: t1 - t0, prism: 0 },
    };
    return Response.json(result);
  }

  try {
    const s = ctx.stats;
    const state = {
      coach_question: QUESTION_TEXT[question],
      user_said: transcript,
      language: LANGUAGES[lang].label,
      exercise: ctx.exercise,
      set: `${ctx.setNumber} of ${ctx.totalSets} planned`,
      reps_done: s ? `${s.reps} of ${s.targetReps}` : null,
      tempo_slowdown_last_vs_first_reps: s?.slowdown ?? null,
      form_score_0_to_100: s?.formScore ?? null,
      shallow_attempts_not_counted: s?.shallow ?? 0,
      context: "Home workout coach for beginners, including older adults. Safety first.",
    };
    const a = await decide(state, {
      intent: {
        type: "choice",
        instructions: `What does the user mean by what they said, in answer to the coach asking '${QUESTION_TEXT[question]}'`,
        criteria: intents,
      },
      push: {
        type: "noul",
        instructions:
          "Given what they said and how the set went, should the coach encourage one more set? Respect what they said: if they want to stop or feel pain, the answer is no.",
      },
      safety: {
        type: "noul",
        instructions: "Is there any sign of pain, injury, dizziness or feeling unwell that means they should stop now?",
      },
    });
    const num = (x: PrismAnswer) => (x.type === "noul" ? x.noul : x.type === "score" ? x.score : 0);
    const intent = a.intent.type === "choice" && a.intent.choice in intents ? (a.intent.choice as Intent) : "unclear";
    const result: ReplyResult = {
      transcript,
      intent,
      intentConfidence: a.intent.type === "choice" ? a.intent.confidence : 0,
      decision: { push: num(a.push), effort: 0, safety: num(a.safety), source: "prism", ms: Date.now() - t1 },
      ms: { stt: t1 - t0, prism: Date.now() - t1 },
    };
    return Response.json(result);
  } catch (e) {
    console.error("Prism reply failed:", (e as Error).message);
    const result: ReplyResult = {
      transcript,
      intent: "unclear",
      intentConfidence: 0,
      decision: { ...fallbackDecision(ctx), ms: 0 },
      ms: { stt: t1 - t0, prism: Date.now() - t1 },
    };
    return Response.json(result);
  }
}
