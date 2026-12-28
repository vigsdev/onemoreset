import { speechToText } from "@/lib/sarvam/stt";
import { chat, CHAT_FAST, type ChatMessage } from "@/lib/sarvam/chat";
import { textToSpeech } from "@/lib/sarvam/tts";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { EXTRA_STYLE } from "@/lib/coach/style";
import { ui } from "@/lib/i18n/ui";
import { askedLanguage, cleanAction, saidName, type TalkAction, type TalkResponse, type TalkTurn } from "@/lib/coach/talk";

// "Talk to anna", any time, about anything fitness.
// Saaras writes down what they said, Sarvam 105B answers as anna (and notes anything worth remembering
// for later workouts), Bulbul says the answer out loud.

const STYLE: Record<LangCode, string> = {
  "ta-IN":
    "Write in Tamil script, spoken Chennai Tamil, respectful plural (நீங்க, பண்ணுங்க). Write English words like squats, protein, set in Tamil script. Style example (not content): 'சூப்பர் கேள்வி! workout முடிஞ்சதும் கொஞ்சம் சுண்டல் சாப்பிடுங்க.'",
  "hi-IN":
    "Write in Devanagari, everyday spoken Hindi, respectful (आप, कीजिए). You are their भैया, so never call them भैया. Style example (not content): 'अच्छा सवाल! workout के बाद थोड़ा दाल या दही लीजिए।'",
  "en-IN": "Write in simple, warm Indian English. Style example (not content): 'Good question! After a workout, have some dal or curd.'",
  ...EXTRA_STYLE,
};

const KEYTERMS = ["squats", "push-ups", "protein", "workout", "knee", "back pain", "sleep", "water", "diet", "weight"];

function rules(lang: LangCode, facts: string) {
  return [
    "You are 'anna', a warm older-brother fitness coach inside OneMoreSet, a home workout app. The user is talking to you out loud. You are the anna. Never address the user as anna, bro or sir; use their name now and then if you know it.",
    STYLE[lang],
    lang === "en-IN" ? "" : `Always write the reply in ${LANGUAGES[lang].english}, in its own script, even when they write in English letters or in English. English words like squats or protein can stay.`,
    "You talk about: workouts and form, their plan, squats, push-ups, chair stands, jumping jacks, walking, stretching, food and protein, water, sleep, rest, weight, motivation and habits.",
    "Questions about food, rice, diet, weight, sleep, energy and daily habits are in your area: just answer them. Only if they ask about something truly unrelated (cricket, films, coding, news), say in a few words that you are their fitness anna, and bring it back to their health. Never write code, news, politics or anything unsafe.",
    "When they mention pain, worry or feeling low, start with care, never with \"good question\" or \"super\". You are not a doctor. For sharp or lasting pain, chest pain, dizziness, an injury, pregnancy or any medical condition: tell them kindly to stop and see a doctor. Never give medicine or supplement doses.",
    "Speak, don't write: answer the question first, in 1 or 2 short sentences, at most 30 words. No lists, no emoji, no markdown. Numbers as digits.",
    "Use only the facts below about the user. Never invent their numbers, meals or history. If you don't know, say so simply. Mention the time of day only when it matters to the question.",
    "The app can count reps with the phone camera, log meals by voice or a photo of the plate, and change today's plan after the morning check-in. Mention one of these only when they ask how to do exactly that; never as an add-on.",
    'Reply with exactly one JSON object and nothing else: {"reply": "what you say out loud", "remember": "...", "action": null}',
    '"action": something the app should do for them right now, or null. Only when they clearly ask for it, or tell you a fact about today. One of:',
    '  {"type": "feel", "feeling": "great|okay|tired|sore|busy|pain"}: they say how they feel today, or that they are short on time today (busy). The app changes today\'s plan: great = a little more, okay = the plan as is, tired or sore = a lighter day, busy = one quick set, pain (real pain, injury, feeling sick) = a rest day with a short walk. Describe the change with exactly these words; tired is NOT a rest day.',
    '  {"type": "log_meal", "food": "what they ate, in their own words, with amounts and which meal if they said"}: they tell you what they ate or drank. The app logs it with protein.',
    '  {"type": "start_workout", "exercise": "squat|pushup|chair|jack or null"}: they want to start a workout now. null means today\'s planned session.',
    '  {"type": "set_minutes", "minutes": 5|10|15|20}: ONLY when they say every day or from now on (round to the nearest). Short on time just today is feel/busy, never set_minutes.',
    '  {"type": "set_lang", "lang": "code"}: they ask you to speak (or the app to switch to) another language. Codes: ta-IN Tamil, hi-IN Hindi, en-IN English, te-IN Telugu, kn-IN Kannada, ml-IN Malayalam, bn-IN Bengali, mr-IN Marathi, gu-IN Gujarati, pa-IN Punjabi, od-IN Odia. Reply in that new language.',
    '  {"type": "set_name", "name": "their name"}: they tell you their name, or ask you to call them something. Use only their name, in Latin letters as they spell it.',
    'Examples: "my name is Meena" / "en peru Meena" / "call me Meena" → {"type": "set_name", "name": "Meena"}. "speak in Tamil" / "Hindi mein bolo" → {"type": "set_lang", "lang": "ta-IN"} / {"type": "set_lang", "lang": "hi-IN"}. Use these actions, not "remember", for names and languages.',
    "When you take an action, say in a few words that you did it (\"Done, I've made today short.\", \"Logged it.\", \"Let's go!\"). Never say the new target number; the app shows it. Never take an action they did not ask for.",
    '"remember": if the user just told you a lasting fact about themselves that matters for future workouts or food (an injury or pain spot, a food they avoid, their schedule, a goal), write it in a few words, in the same language and script as your reply, about the user, like "Left knee hurts on deep squats", "Doesn’t eat eggs", "Works night shifts". Skip it if the facts below already say it. Otherwise "".',
    "",
    "Facts about the user:",
    facts || "Nothing yet.",
  ].join("\n");
}

/** Every top-level {...} in the text, in order (the model sometimes adds a second object or stray words). */
function objects(raw: string) {
  const out: string[] = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "{") {
      if (depth++ === 0) start = i;
    } else if (c === "}" && depth > 0 && --depth === 0) out.push(raw.slice(start, i + 1));
  }
  return out;
}

function parse(raw: string): { reply: string; remember: string; action: TalkAction | null } {
  for (const json of objects(raw)) {
    try {
      const o = JSON.parse(json) as { reply?: unknown; remember?: unknown; action?: unknown };
      if (typeof o.reply === "string" && o.reply.trim()) {
        return { reply: o.reply.trim(), remember: typeof o.remember === "string" ? o.remember.trim() : "", action: cleanAction(o.action) };
      }
    } catch {
      /* try the next object */
    }
  }
  console.warn("talk: no JSON in answer:", raw.slice(0, 300));
  // Plain words are fine as the reply; anything that looks like JSON or "key: value" is not something to say out loud.
  const plain = /[{}]|\b(type|lang|reply|remember|action)\s*:/i.test(raw) ? "" : raw.replace(/"/g, "").trim();
  return { reply: plain, remember: "", action: null };
}

/** Keeps whole sentences up to a word budget, so a long answer still ends cleanly when spoken. */
function trimSpoken(line: string, maxWords: number) {
  const clean = line.replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();
  const sentences = clean.match(/[^.!?।]+[.!?।]*/g) ?? [clean];
  let out = "";
  for (const s of sentences) {
    const next = (out + " " + s.trim()).trim();
    if (out && next.split(/\s+/).length > maxWords) break;
    out = next;
  }
  return out;
}

export async function POST(request: Request) {
  const form = await request.formData();
  let lang = String(form.get("lang") ?? "en-IN") as LangCode;
  if (!(lang in LANGUAGES)) return Response.json({ error: "unsupported lang" }, { status: 400 });
  const audio = form.get("audio");
  let history: TalkTurn[] = [];
  let facts = "";
  try {
    history = (JSON.parse(String(form.get("history") ?? "[]")) as TalkTurn[]).slice(-8);
    facts = (JSON.parse(String(form.get("facts") ?? "[]")) as string[]).slice(0, 30).join("\n").slice(0, 3000);
  } catch {
    return Response.json({ error: "bad history or facts" }, { status: 400 });
  }

  let transcript = String(form.get("text") ?? "").slice(0, 400).trim();
  if (audio instanceof Blob) {
    try {
      const clip = new Blob([await audio.arrayBuffer()], { type: audio.type.split(";")[0] || "audio/webm" });
      const r = await speechToText({ audio: clip, filename: (audio as File).name || "talk.webm", lang, mode: "codemix", keyterms: KEYTERMS });
      transcript = r.transcript.trim();
    } catch (e) {
      console.error("talk: Saaras failed:", (e as Error).message);
      return Response.json({ error: "speech-to-text failed" }, { status: 502 });
    }
  }
  if (!transcript) return Response.json({ error: "nothing heard", transcript }, { status: 422 });

  // "Speak in Tamil": switch here, so anna answers in the new language with its own voice.
  const wanted = askedLanguage(transcript);
  const switched: TalkAction | null = wanted && wanted !== lang ? { type: "set_lang", lang: wanted } : null;
  if (switched) lang = wanted!;

  const messages: ChatMessage[] = [
    { role: "system", content: rules(lang, switched ? `${facts}\nUntil now you spoke ${LANGUAGES[String(form.get("lang")) as LangCode].english}. They just asked for ${LANGUAGES[lang].english}, and the app has switched. Say yes warmly in one short sentence.` : facts) },
    ...history.map(h => ({
      role: h.role === "user" ? ("user" as const) : ("assistant" as const),
      content: h.role === "user" ? h.text.slice(0, 400) : JSON.stringify({ reply: h.text.slice(0, 400), remember: "", action: cleanAction(h.action) }),
    })),
    { role: "user", content: transcript },
  ];

  let reply = "", remember = "", name = "", action: TalkAction | null = null;
  try {
    let raw = await chat({ model: CHAT_FAST, messages, maxTokens: 360, temperature: 0.5, reasoningEffort: "none" });
    // Now and then the model sends back nothing: one more try before giving up.
    if (!raw.trim()) raw = await chat({ model: CHAT_FAST, messages, maxTokens: 360, temperature: 0.7, reasoningEffort: "none" });
    ({ reply, remember, action } = parse(raw));
    if (!reply) ({ reply, remember, action } = parse(await chat({ model: CHAT_FAST, messages, maxTokens: 360, temperature: 0.7, reasoningEffort: "none" })));
    // Switching language and still no words back: a short, fixed yes in the new language.
    if (!reply && switched) reply = ui(lang)("talk_lang_ok");
    if (switched) action = switched;
    else if (action?.type === "set_lang") action = null; // only switch when they plainly asked
    if (action?.type === "set_name") {
      name = action.name;
      action = null;
    }
    name ||= saidName(transcript) ?? "";
    if (name && /name|பேர|पेयर|नाम/i.test(remember)) remember = ""; // the name goes on the profile, not in the list
    reply = trimSpoken(reply, lang === "en-IN" ? 40 : 48);
    remember = remember.slice(0, 120);
  } catch (e) {
    console.error("talk: 105B failed:", (e as Error).message);
    return Response.json({ error: "no answer", transcript }, { status: 502 });
  }
  if (!reply) return Response.json({ error: "no answer", transcript }, { status: 502 });

  let spoken: string | null = null;
  try {
    const mp3 = await textToSpeech({ text: reply, lang, speaker: DEFAULT_VOICE[lang], pace: 1.05 });
    spoken = `data:audio/mpeg;base64,${mp3.toString("base64")}`;
  } catch (e) {
    // The text still shows; anna just doesn't say it this time.
    console.error("talk: Bulbul failed:", (e as Error).message);
  }
  console.log(`[talk] ${lang} "${transcript}" → ${reply}${remember ? ` (remember: ${remember})` : ""}${action ? ` (action: ${JSON.stringify(action)})` : ""}`);
  return Response.json({ transcript, reply, remember, action, ...(name ? { name } : {}), audio: spoken } satisfies TalkResponse);
}
