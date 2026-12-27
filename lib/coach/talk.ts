// "Talk to anna": shared between /api/talk and the chat screen.
import { EX } from "@/lib/exercises";
import { dayKey, summary, type Progress } from "@/lib/progress/plan";
import { AGE_LABEL, WHY_LABEL, suggestPlan } from "@/lib/progress/profile";

export type TalkTurn = { role: "user" | "anna"; text: string };
export type TalkResponse = { transcript: string; reply: string; remember: string; audio: string | null };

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
  const h = now.getHours();
  f.push(`Time now: ${h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"}.`);
  return f;
}
