// Today's session: the main exercise from the plan, plus a warm-up and a finisher when there's time.
// Pure and predictable: built in code from minutes a day, age, reason and the check-in.
import type { AgeBand, Why } from "./profile";
import type { Exercise, Progress, WorkoutRecord } from "./plan";
import { dayKey, splitTarget, summary } from "./plan";
import type { Feeling } from "./checkin";

export const MINUTES = [5, 10, 15, 20] as const;
export type Minutes = (typeof MINUTES)[number];

export type Block = { exercise: Exercise; sets: number; reps: number; role: "warmup" | "main" | "finisher" };

/** Rough seconds per rep, for the time estimate. */
const SEC_PER_REP: Record<Exercise, number> = { squat: 3, pushup: 3, chair: 4, jack: 1.5 };
const REST_BETWEEN_SETS = 40;
const BETWEEN_EXERCISES = 60;
const GET_READY = 20;

export function blockSeconds(b: Block) {
  return GET_READY + b.sets * b.reps * SEC_PER_REP[b.exercise] + (b.sets - 1) * REST_BETWEEN_SETS;
}

/** Estimated minutes for the whole session, rounded up. */
export function sessionMinutes(blocks: Block[]) {
  return blocks.length ? Math.ceil(sessionSeconds(blocks) / 60) : 0;
}

type Who = { age: AgeBand; why: Why; minutes?: Minutes };

const older = (a: AgeBand) => a === "50s" || a === "60plus";
/** Knees, back, or 60+: no push-ups, chair stands instead. */
const gentle = (w: Who) => w.why === "joints" || w.age === "60plus";

function warmup(w: Who, main: Exercise, sets: number): Block {
  if (main === "jack") return { exercise: "chair", sets, reps: 8, role: "warmup" };
  return { exercise: "jack", sets, reps: older(w.age) ? 15 : 20, role: "warmup" };
}

function finisher(w: Who, main: Exercise, sets: number, mainLeft: number): Block {
  // Never bigger than the main exercise: a third of what is left today, at least 5.
  const cap = (n: number) => Math.min(n, Math.max(5, Math.round(mainLeft / 3)));
  const pushReps: Record<AgeBand, number> = { under30: 10, "30s": 8, "40s": 6, "50s": 5, "60plus": 5 };
  if (main === "pushup") return { exercise: gentle(w) ? "chair" : "squat", sets, reps: cap(gentle(w) ? 8 : 10), role: "finisher" };
  if (main === "chair") return { exercise: "jack", sets, reps: cap(15), role: "finisher" };
  if (gentle(w)) return { exercise: "chair", sets, reps: cap(8), role: "finisher" };
  return { exercise: "pushup", sets, reps: cap(pushReps[w.age]), role: "finisher" };
}

/** An extra exercise for long sessions: one not already in the session, gentle where needed. Never the main
 * exercise: once its target is hit (the 30-second check counts too), more of it would go past the plan. */
function extra(w: Who, used: Exercise[], sets: number): Block | null {
  const order: Exercise[] = gentle(w) ? ["chair", "jack", "squat"] : ["jack", "chair", "squat", "pushup"];
  const ex = order.find(e => !used.includes(e));
  if (!ex) return null;
  const reps: Record<Exercise, number> = { jack: 20, chair: 8, squat: 10, pushup: 5 };
  return { exercise: ex, sets, reps: reps[ex], role: "finisher" };
}

/**
 * Today's blocks. `mainLeft` is how many of the main exercise are still to do today (0 = target hit).
 * 5 min: main only. 10: warm-up + main. 15: + a finisher. 20: longer warm-up and finisher.
 * Then, when the main target is small (early days), more rounds of the warm-up and finisher, and if needed
 * one extra exercise, fill the time they picked, never going over it. The main exercise always follows the plan.
 * Check-in: rest day → nothing; busy → main only; tired or sore → no finisher and no filling.
 */
export function buildSession(w: Who, main: Exercise, mainLeft: number, feeling?: Feeling | null): Block[] {
  if (feeling === "pain") return [];
  const minutes = w.minutes ?? 10;
  const blocks: Block[] = [];
  const light = feeling === "busy" || feeling === "tired" || feeling === "sore";
  const withWarmup = minutes >= 10 && feeling !== "busy";
  const withFinisher = minutes >= 15 && !light;
  if (withWarmup) blocks.push(warmup(w, main, minutes >= 20 ? 2 : 1));
  if (mainLeft > 0) blocks.push({ exercise: main, ...splitTarget(mainLeft), role: "main" });
  if (withFinisher) blocks.push(finisher(w, main, minutes >= 20 ? 3 : 2, mainLeft));
  if (minutes >= 10 && !light) fill(w, main, mainLeft, blocks, minutes);
  else for (const b of blocks) if (b.role !== "main") trim(b, mainLeft);
  return blocks;
}

/**
 * Most reps of a warm-up or finisher in one day, in proportion to the main exercise. On day 1 with 10 squats
 * that's about 30 jumping jacks or 6 push-ups, not 120 jacks: early sessions are short, and grow with the plan.
 */
const SHARE: Record<Exercise, number> = { jack: 3, chair: 1, squat: 1, pushup: 0.6 };
const FLOOR: Record<Exercise, number> = { jack: 20, chair: 8, squat: 8, pushup: 5 };
export const dayCap = (e: Exercise, mainLeft: number) => Math.max(FLOOR[e], Math.round(SHARE[e] * Math.max(mainLeft, 10)));

/** Trims a warm-up or finisher to its day cap: fewer rounds first, then fewer reps. */
function trim(b: Block, mainLeft: number) {
  const cap = dayCap(b.exercise, mainLeft);
  while (b.sets > 1 && b.sets * b.reps > cap) b.sets--;
  if (b.sets * b.reps > cap) b.reps = Math.max(3, Math.floor(cap / b.sets));
}

/** Grows the session toward `minutes`, one round at a time, keeping it under the time and every block under its day cap. */
function fill(w: Who, main: Exercise, mainLeft: number, blocks: Block[], minutes: number) {
  const limit = minutes * 60;
  for (const b of blocks) if (b.role !== "main") trim(b, mainLeft);
  const maxSets = minutes >= 20 ? 4 : 3;
  const fits = () => sessionSeconds(blocks) <= limit && blocks.every(b => b.role === "main" || b.sets * b.reps <= dayCap(b.exercise, mainLeft));
  const tryStep = (apply: () => void, undo: () => void) => {
    apply();
    if (fits()) return true;
    undo();
    return false;
  };
  for (let guard = 0; guard < 20 && limit - sessionSeconds(blocks) >= 60; guard++) {
    const others = blocks.filter(b => b.role !== "main" && b.sets < maxSets);
    // One more round of the warm-up or finisher with the fewest sets.
    const b = others.sort((x, y) => x.sets - y.sets)[0];
    if (b && tryStep(() => b.sets++, () => b.sets--)) continue;
    // Then a few more reps per round, within sensible limits.
    const roomy = blocks.filter(x => x.role !== "main" && x.reps < REP_LIMIT[x.exercise]).sort((x, y) => x.reps / REP_LIMIT[x.exercise] - y.reps / REP_LIMIT[x.exercise])[0];
    const step = roomy ? (roomy.exercise === "jack" ? 5 : roomy.exercise === "pushup" ? 1 : 2) : 0;
    if (roomy && tryStep(() => (roomy.reps += step), () => (roomy.reps -= step))) continue;
    // Nothing left to grow: add a finisher (10-minute sessions start without one), then an extra exercise.
    const add = blocks.some(x => x.role === "finisher") ? extra(w, [main, ...blocks.map(x => x.exercise)], 1) : finisher(w, main, 1, mainLeft);
    if (add) trim(add, mainLeft);
    if (add && blocks.length < 4 && tryStep(() => blocks.push(add), () => blocks.pop())) continue;
    break;
  }
}

/** Most reps per round of a warm-up or finisher. */
const REP_LIMIT: Record<Exercise, number> = { jack: 40, chair: 12, squat: 15, pushup: 10 };

function sessionSeconds(blocks: Block[]) {
  return blocks.reduce((n, b) => n + blockSeconds(b), 0) + Math.max(0, blocks.length - 1) * BETWEEN_EXERCISES;
}

/** A warm-up or finisher counts as done once today's reps of that exercise cover it. The main block follows the target. */
export function blockDone(b: Block, workouts: WorkoutRecord[], now: Date) {
  if (b.role === "main") return false;
  const today = dayKey(now);
  const done = workouts.filter(w => w.exercise === b.exercise && dayKey(w.at) === today).reduce((n, w) => n + w.totalReps, 0);
  return done >= b.sets * b.reps;
}

/**
 * Today's session from saved progress: the blocks, which are done, and the next one to do.
 * Null without a plan; empty on a rest day.
 */
export function todaySession(p: Progress, now: Date) {
  const c = p.challenge;
  if (!c) return null;
  const s = summary(p, now, c.exercise);
  if (!s.challenge) return null;
  if (s.challenge.rest) return { blocks: [] as Block[], done: [] as boolean[], next: null, left: 0 };
  const left = Math.max(0, s.challenge.target - s.doneToday);
  const who = p.profile ?? { age: "30s" as const, why: "active" as const, minutes: 10 as const };
  const blocks = buildSession(who, c.exercise, left, s.checkin?.feeling);
  const done = blocks.map(b => (b.role === "main" ? left === 0 : blockDone(b, p.workouts, now)));
  return { blocks, done, next: blocks.find((_, i) => !done[i]) ?? null, left };
}
