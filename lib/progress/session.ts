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
  if (!blocks.length) return 0;
  return Math.ceil((blocks.reduce((n, b) => n + blockSeconds(b), 0) + (blocks.length - 1) * BETWEEN_EXERCISES) / 60);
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

/**
 * Today's blocks. `mainLeft` is how many of the main exercise are still to do today (0 = target hit).
 * 5 min: main only. 10: warm-up + main. 15: + a finisher. 20: longer warm-up and finisher.
 * Check-in: rest day → nothing; busy → main only; tired or sore → no finisher.
 */
export function buildSession(w: Who, main: Exercise, mainLeft: number, feeling?: Feeling | null): Block[] {
  if (feeling === "pain") return [];
  const minutes = w.minutes ?? 10;
  const blocks: Block[] = [];
  const withWarmup = minutes >= 10 && feeling !== "busy";
  const withFinisher = minutes >= 15 && feeling !== "busy" && feeling !== "tired" && feeling !== "sore";
  if (withWarmup) blocks.push(warmup(w, main, minutes >= 20 ? 2 : 1));
  if (mainLeft > 0) blocks.push({ exercise: main, ...splitTarget(mainLeft), role: "main" });
  if (withFinisher) blocks.push(finisher(w, main, minutes >= 20 ? 3 : 2, mainLeft));
  return blocks;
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
