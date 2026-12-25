import type { FormFlag, Rep } from "../pose/engines/types";

export type SetStats = {
  reps: number;
  targetReps: number;
  /** Average rep duration in ms. */
  avgRepMs: number;
  /** Last reps' duration ÷ first reps' duration. Above 1 = slowing down (fatigue). */
  slowdown: number;
  /** 0–100: average rep quality (depth × posture). Shallow attempts that didn't count score 40 each. */
  formScore: number;
  /** Attempts that were too shallow to count. */
  shallow: number;
  flags: Partial<Record<FormFlag, number>>;
  /** Average lowest joint angle (degrees). Smaller = deeper. */
  avgDepth: number;
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

const SHALLOW_SCORE = 40;

export function summarizeSet(reps: Rep[], targetReps: number, shallow = 0): SetStats {
  const ms = reps.map(r => r.durationMs);
  const k = Math.min(3, Math.floor(reps.length / 2)) || 1;
  const first = avg(ms.slice(0, k));
  const last = avg(ms.slice(-k));
  const flags: Partial<Record<FormFlag, number>> = {};
  for (const r of reps) for (const f of r.flags) flags[f] = (flags[f] ?? 0) + 1;
  const scores = [...reps.map(r => r.quality), ...Array<number>(shallow).fill(SHALLOW_SCORE)];
  return {
    reps: reps.length,
    targetReps,
    avgRepMs: Math.round(avg(ms)),
    slowdown: first ? Math.round((last / first) * 100) / 100 : 1,
    formScore: reps.length ? Math.round(avg(scores)) : 0,
    shallow,
    flags,
    avgDepth: Math.round(avg(reps.map(r => r.minAngle))),
  };
}

/** Average form score across sets, weighted by reps. */
export function workoutFormScore(sets: SetStats[]): number {
  const reps = sets.reduce((s, x) => s + x.reps, 0);
  return reps ? Math.round(sets.reduce((s, x) => s + x.formScore * x.reps, 0) / reps) : 0;
}
