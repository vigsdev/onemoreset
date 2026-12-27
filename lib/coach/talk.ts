// "Talk to anna": shared between /api/talk and the chat screen.
import { EX } from "@/lib/exercises";
import { dayKey, summary, type Progress } from "@/lib/progress/plan";
import { AGE_LABEL, WHY_LABEL, suggestPlan } from "@/lib/progress/profile";

export type TalkTurn = { role: "user" | "anna"; text: string; action?: unknown };
/** Something anna does in the app because of what they said. The phone carries it out and can undo it. */
export type TalkAction =
  | { type: "feel"; feeling: "great" | "okay" | "tired" | "sore" | "busy" | "pain" }
  | { type: "log_meal"; food: string }
  | { type: "start_workout"; exercise: "squat" | "pushup" | "chair" | "jack" | null }
  | { type: "set_minutes"; minutes: 5 | 10 | 15 | 20 };
export type TalkResponse = { transcript: string; reply: string; remember: string; action: TalkAction | null; audio: string | null };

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
    default:
      return null;
  }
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
  f.push(`Time now: ${h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"}.`);
  return f;
}
