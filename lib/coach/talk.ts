// "Talk to anna": shared between /api/talk and the chat screen.
import { EX } from "@/lib/exercises";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { dayKey, summary, type Progress } from "@/lib/progress/plan";
import { AGE_LABEL, WHY_LABEL, suggestPlan } from "@/lib/progress/profile";

export type TalkTurn = { role: "user" | "anna"; text: string; action?: unknown };
/** Something anna does in the app because of what they said. The phone carries it out and can undo it. */
export type TalkAction =
  | { type: "feel"; feeling: "great" | "okay" | "tired" | "sore" | "busy" | "pain" }
  | { type: "log_meal"; food: string }
  | { type: "start_workout"; exercise: "squat" | "pushup" | "chair" | "jack" | null }
  | { type: "set_minutes"; minutes: 5 | 10 | 15 | 20 }
  | { type: "set_lang"; lang: LangCode }
  | { type: "set_name"; name: string };
export type TalkResponse = { transcript: string; reply: string; remember: string; action: TalkAction | null; /** A name they said, saved alongside any action. */ name?: string; audio: string | null };

const FEELS = ["great", "okay", "tired", "sore", "busy", "pain"];
const EXS = ["squat", "pushup", "chair", "jack"];

/** Keeps only an action the app knows how to do, with valid values. */
export function cleanAction(a: unknown): TalkAction | null {
  if (!a || typeof a !== "object") return null;
  const o = a as Record<string, unknown>;
  switch (o.type) {
    case "feel":
      return typeof o.feeling === "string" && FEELS.includes(o.feeling) ? { type: "feel", feeling: o.feeling as never } : null;
    case "log_meal":
      return typeof o.food === "string" && o.food.trim() ? { type: "log_meal", food: o.food.trim().slice(0, 200) } : null;
    case "start_workout":
      return { type: "start_workout", exercise: typeof o.exercise === "string" && EXS.includes(o.exercise) ? (o.exercise as never) : null };
    case "set_minutes": {
      const m = Number(o.minutes);
      return [5, 10, 15, 20].includes(m) ? { type: "set_minutes", minutes: m as 5 | 10 | 15 | 20 } : null;
    }
    case "set_lang":
      return typeof o.lang === "string" && o.lang in LANGUAGES ? { type: "set_lang", lang: o.lang as LangCode } : null;
    case "set_name": {
      const n = typeof o.name === "string" ? o.name.trim().replace(/[^\p{L}\p{M} .'-]/gu, "").slice(0, 30).trim() : "";
      return n ? { type: "set_name", name: n } : null;
    }
    default:
      return null;
  }
}

/** Names people use for each language, in English letters and in its own script. */
const LANG_WORDS: Record<LangCode, string[]> = {
  "en-IN": ["english", "angrezi", "ஆங்கில", "इंग्लिश", "अंग्रेज़ी", "अंग्रेजी"],
  "ta-IN": ["tamil", "thamizh", "tamizh", "தமிழ்", "तमिल"],
  "hi-IN": ["hindi", "हिंदी", "हिन्दी", "ஹிந்தி", "இந்தி"],
  "te-IN": ["telugu", "తెలుగు", "तेलुगु"],
  "kn-IN": ["kannada", "ಕನ್ನಡ", "कन्नड़"],
  "ml-IN": ["malayalam", "മലയാളം", "मलयालम"],
  "bn-IN": ["bengali", "bangla", "বাংলা", "बंगाली"],
  "mr-IN": ["marathi", "मराठी"],
  "gu-IN": ["gujarati", "ગુજરાતી", "गुजराती"],
  "pa-IN": ["punjabi", "ਪੰਜਾਬੀ", "पंजाबी"],
  "od-IN": ["odia", "oriya", "ଓଡ଼ିଆ", "ओड़िया"],
};
const ASK_WORDS = /speak|talk|reply|answer|switch|change|language|bol|baat|mein|pesu|pesa|பேசு|बोल|बात|में/i;

/** "Speak in Tamil", "Hindi mein bolo", "தமிழ்ல பேசுங்க": the language they want anna to switch to, if any. */
export function askedLanguage(said: string): LangCode | null {
  const s = ` ${said.toLowerCase()} `;
  if (!ASK_WORDS.test(s) && said.trim().split(/\s+/).length > 3) return null;
  const hits = (Object.keys(LANG_WORDS) as LangCode[]).filter(l => LANG_WORDS[l].some(w => s.includes(w)));
  return hits.length === 1 ? hits[0] : null;
}

const NAME_ASKS = [
  /\bmy name is ([\p{L}][\p{L}.'-]*)/iu,
  /\bcall me ([\p{L}][\p{L}.'-]*)/iu,
  /\b(?:en|enoda|ennoda) per(?:u|ar)? ([\p{L}][\p{L}.'-]*)/iu,
  /\bme(?:r|l)a naam ([\p{L}][\p{L}.'-]*)/iu,
  /என் பேரு ([\p{L}\p{M}]+)/u,
  /என் பெயர் ([\p{L}\p{M}]+)/u,
  /मेरा नाम ([\p{L}\p{M}]+)/u,
];
const NOT_NAMES = new Set(["is", "a", "the", "not", "hai", "है"]);

/** "My name is Meena", "en peru Meena", "मेरा नाम मीना है": the name, if they said it plainly. */
export function saidName(said: string): string | null {
  for (const re of NAME_ASKS) {
    const n = said.match(re)?.[1]?.replace(/[.'-]+$/, "");
    if (n && !NOT_NAMES.has(n.toLowerCase())) return n.charAt(0).toUpperCase() + n.slice(1);
  }
  return null;
}

/** What anna knows about the user, as plain facts in English. Built on the phone from saved progress. */
export function talkFacts(p: Progress, now: Date): string[] {
  const f: string[] = [];
  const who = p.profile;
  if (who) {
    if (who.name) f.push(`Their name: ${who.name}.`);
    f.push(`Age: ${AGE_LABEL[who.age]}. Why they work out: ${WHY_LABEL[who.why]}.`);
    if (who.minutes) f.push(`They have about ${who.minutes} minutes a day.`);
    if (who.weightKg) f.push(`Weight: ${who.weightKg} kg.`);
  }
  const c = p.challenge;
  if (c) {
    const s = summary(p, now, c.exercise);
    const name = EX[c.exercise].en;
    f.push(`Their plan: work up to ${c.goal} ${name} a day over ${c.days} days.`);
    if (s.challenge) {
      f.push(
        s.challenge.rest
          ? "Today is a rest day."
          : `Today: ${s.doneToday} of ${s.challenge.target} ${name} done (day ${Math.min(s.challenge.day, c.days)} of ${c.days}).`,
      );
    }
    if (s.streak > 1) f.push(`Streak: ${s.streak} days in a row.`);
    if (s.checkin) f.push(`This morning they said they feel: ${s.checkin.feeling}.`);
  }
  const recent = p.workouts.slice(-5).map(w => {
    const days = Math.round((new Date(dayKey(now)).getTime() - new Date(dayKey(w.at)).getTime()) / 86_400_000);
    const when = days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
    return `${w.totalReps} ${EX[w.exercise].en} ${when} (form ${w.formScore}/100)`;
  });
  if (recent.length) f.push(`Recent workouts: ${recent.join("; ")}.`);
  else f.push("They have not done a workout yet.");
  const today = (p.meals ?? []).filter(m => m.day === dayKey(now));
  const protein = Math.round(today.flatMap(m => m.items).reduce((s, i) => s + i.protein, 0));
  const goal = who ? suggestPlan(who).proteinG : null;
  if (today.length) f.push(`Eaten today: ${today.flatMap(m => m.items.map(i => i.name)).slice(0, 12).join(", ")} (about ${protein} g protein${goal ? `, target ${goal} g` : ""}).`);
  for (const m of (p.memories ?? []).slice(-15)) f.push(`They told you before: ${m.text}`);
  f.push(c ? "The app can change today's plan for them." : "They have no plan yet, so the app cannot change today's plan (feel action does nothing).");
  if (!who) f.push("They have not set up a profile, so set_minutes does nothing.");
  const h = now.getHours();
  f.push(`Time now (for meal or sleep timing only): ${h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"}.`);
  return f;
}
