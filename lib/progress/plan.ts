import type { MealItem, MealName } from "@/lib/meal/types";
import type { Profile } from "./profile";
import { adjustTarget, type CheckIn } from "./checkin";
// "Anna remembers you": workout history, streak and a goal plan, kept on the device.
// Everything here is pure (takes `now`), so it is easy to test. Storage lives in store.ts.

import type { Exercise } from "@/lib/exercises";
export type { Exercise };

export type WorkoutRecord = {
  at: string; // ISO time
  exercise: Exercise;
  lang: string;
  sets: { reps: number; formScore: number }[];
  totalReps: number;
  formScore: number;
  /** Sets done beyond the plan (said yes to "one more set?"). */
  bonusSets: number;
};

/** A goal like "100 squats a day within 5 days". */
export type Challenge = { exercise: Exercise; goal: number; days: number; startedOn: string /* YYYY-MM-DD */ };

export type Promise_ = { at: string; exercise: Exercise; lang: string };

/** A meal the user told the anna about. `day` is the day it was eaten (YYYY-MM-DD). */
export type MealRecord = { at: string; day: string; meal: MealName; items: MealItem[]; transcript: string; lang: string };

/** Something the user told anna in a chat that matters for later workouts (a sore knee, no eggs, works nights). */
export type Memory = { at: string; text: string; lang: string };
/** One turn of the "talk to anna" chat. */
export type ChatTurn = { role: "user" | "anna"; text: string; at: string; /** What anna did with it, as sent by the model. */ action?: unknown };

export type Progress = {
  workouts: WorkoutRecord[];
  meals: MealRecord[];
  challenge?: Challenge;
  promise?: Promise_;
  profile?: Profile;
  checkins?: CheckIn[];
  /** Language picked in the nav bar (also kept on the profile once there is one). */
  lang?: string;
  /** A 30-second check done before there was a profile; setup moves it onto the profile. */
  baseline?: Partial<Record<Exercise, number>>;
  memories?: Memory[];
  chat?: ChatTurn[];
};

export const EMPTY: Progress = { workouts: [], meals: [] };

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(d: Date | string) {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

function daysBetween(a: string, b: string) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** Reps per day for one exercise. */
export function repsByDay(workouts: WorkoutRecord[], exercise: Exercise) {
  const m = new Map<string, number>();
  for (const w of workouts) if (w.exercise === exercise) m.set(dayKey(w.at), (m.get(dayKey(w.at)) ?? 0) + w.totalReps);
  return m;
}

/** Consecutive active days (a workout, or a rest-day walk), ending today (or yesterday, if today isn't done yet). */
export function streak(workouts: WorkoutRecord[], now: Date, walkDays: string[] = []) {
  const days = new Set([...workouts.map(w => dayKey(w.at)), ...walkDays]);
  const today = dayKey(now);
  let d = new Date(now);
  if (!days.has(today)) d = new Date(now.getTime() - 86_400_000);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d = new Date(d.getTime() - 86_400_000);
  }
  return n;
}

/** 1-based day of the challenge today (can be past `days` if it's running late). */
export function challengeDay(c: Challenge, now: Date) {
  return daysBetween(c.startedOn, dayKey(now)) + 1;
}

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** The base ramp: about 30% of the goal on day 1, the full goal on the last day. */
export function basePlan(c: Challenge) {
  return Array.from({ length: c.days }, (_, i) =>
    i === c.days - 1 ? c.goal : round5(c.goal * (0.3 + (0.7 * i) / Math.max(1, c.days - 1))),
  );
}

/**
 * Today's target. Follows the ramp, but if yesterday fell well short, today steps up gently from what was
 * actually done instead of jumping ahead.
 */
export function todayTarget(c: Challenge, workouts: WorkoutRecord[], now: Date) {
  const plan = basePlan(c);
  const day = Math.min(challengeDay(c, now), c.days);
  const target = plan[day - 1];
  if (day === 1) return target;
  const yesterday = repsByDay(workouts, c.exercise).get(dayKey(new Date(now.getTime() - 86_400_000))) ?? 0;
  const yesterdayTarget = plan[day - 2];
  if (yesterday >= yesterdayTarget * 0.8) return target;
  const step = plan[1] - plan[0];
  return Math.min(target, round5(Math.max(yesterday, plan[0]) + step));
}

/** Split a daily rep target into sets: one set for 12 or fewer, else 3+ sets of at most 20. */
export function splitTarget(target: number) {
  if (target <= 12) return { sets: 1, reps: target }; // a few left over: one set, not "3 × 1"
  for (const sets of [3, 4, 5, 6]) {
    const reps = Math.round(target / sets);
    if (reps <= 20) return { sets, reps };
  }
  return { sets: 6, reps: Math.round(target / 6) };
}

/** What the anna knows when she greets you or wraps up. */
export function summary(p: Progress, now: Date, exercise: Exercise) {
  const byDay = repsByDay(p.workouts, exercise);
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000));
  const last = [...p.workouts].reverse().find(w => w.exercise === exercise);
  const c = p.challenge?.exercise === exercise ? p.challenge : undefined;
  const todayMeals = (p.meals ?? []).filter(m => m.day === today);
  const eaten = todayMeals.flatMap(m => m.items);
  const yesterdayMeals = (p.meals ?? []).filter(m => m.day === yesterday).flatMap(m => m.items);
  const daysSinceLast = last ? daysBetween(dayKey(last.at), today) : null;
  const checkin = (p.checkins ?? []).findLast(x => x.day === today) ?? null;
  const base = c ? todayTarget(c, p.workouts, now) : 0;
  // How long since the last workout before today, so a workout done today doesn't change the check-in.
  const gapBeforeToday = [...p.workouts].reverse().find(w => dayKey(w.at) !== today);
  const adjusted = c && checkin ? adjustTarget(checkin.feeling, base, c.goal, gapBeforeToday ? daysBetween(dayKey(gapBeforeToday.at), today) : null) : null;
  return {
    exercise,
    name: p.profile?.name?.trim() || null,
    doneToday: byDay.get(today) ?? 0,
    yesterday: byDay.get(yesterday) ?? 0,
    lastWorkoutDay: last ? dayKey(last.at) : null,
    /** 0 = earlier today, 1 = yesterday, null = never. */
    daysSinceLast,
    workoutsToday: p.workouts.filter(w => w.exercise === exercise && dayKey(w.at) === today).length,
    lastFormScore: last?.formScore ?? null,
    streak: streak(p.workouts, now, (p.checkins ?? []).filter(x => x.walkedAt).map(x => x.day)),
    totalWorkouts: p.workouts.length,
    promisedToday: !!p.promise && dayKey(p.promise.at) === today,
    proteinToday: Math.round(eaten.reduce((n, x) => n + x.protein, 0)),
    kcalToday: Math.round(eaten.reduce((n, x) => n + x.kcal, 0)),
    mealsToday: [...new Set(todayMeals.map(m => m.meal))],
    proteinYesterday: yesterdayMeals.length ? Math.round(yesterdayMeals.reduce((n, x) => n + x.protein, 0)) : null,
    checkin,
    challenge: c
      ? {
          goal: c.goal,
          days: c.days,
          day: challengeDay(c, now),
          /** The plan's number for today, before the check-in. */
          base,
          /** Today's target after the check-in (0 on a rest day). */
          target: adjusted ? adjusted.target : base,
          rest: adjusted?.rest ?? false,
          why: adjusted?.why ?? null,
          best: Math.max(0, ...byDay.values()),
        }
      : null,
  };
}

export type Summary = ReturnType<typeof summary>;
