import type { Exercise } from "@/lib/exercises";
import type { SetStats } from "./stats";

export type DecideRequest = {
  exercise: Exercise;
  setNumber: number;
  totalSets: number;
  stats: SetStats;
  /** What the user last said, if anything (from voice commands). */
  said?: string;
};

export type Decision = {
  /** Probability (0–1) that the user can safely do one more set with good form. */
  push: number;
  /** Expected effort level, 0 (easy) to 4 (exhausted). */
  effort: number;
  /** Probability (0–1) of pain or form breakdown that means stop. */
  safety: number;
  source: "prism" | "fallback";
  ms: number;
};

/** Used if Prism is unreachable, so the workout never gets stuck. */
export function fallbackDecision(r: DecideRequest): Decision {
  const { stats } = r;
  let push = 0.75;
  if (stats.slowdown > 1.4) push -= 0.25;
  if (stats.formScore < 85) push -= 0.15;
  if (stats.formScore < 70) push -= 0.15;
  if (r.setNumber >= r.totalSets) push -= 0.15;
  return { push: Math.max(0.05, Math.min(0.95, push)), effort: 2, safety: 0.1, source: "fallback", ms: 0 };
}
