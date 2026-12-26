import { EX } from "@/lib/exercises";
// Who the user is and the plan built from it. Pure functions, kept on the device.
import type { Challenge, Exercise } from "./plan";
import type { UiKey } from "@/lib/i18n/ui";
import type { Minutes } from "./session";

export const AGES = ["under30", "30s", "40s", "50s", "60plus"] as const;
export type AgeBand = (typeof AGES)[number];
export const AGE_LABEL: Record<AgeBand, string> = {
  under30: "Under 30",
  "30s": "30s",
  "40s": "40s",
  "50s": "50s",
  "60plus": "60+",
};

export const WHYS = ["lose_weight", "stronger", "active", "joints", "start"] as const;
export type Why = (typeof WHYS)[number];
export const WHY_LABEL: Record<Why, string> = {
  lose_weight: "Lose weight",
  stronger: "Get stronger",
  active: "Stay active",
  joints: "Knees and back",
  start: "Just start",
};

export type Profile = {
  name: string;
  age: AgeBand;
  why: Why;
  weightKg?: number;
  lang: string;
  /** Reps done in the 30-second check, per exercise. */
  baseline: Partial<Record<Exercise, number>>;
  /** Minutes a day they have for a workout. */
  minutes?: Minutes;
  createdAt: string;
};

export type SuggestedPlan = {
  exercise: Exercise;
  /** Daily reps to reach by the last day. */
  goal: number;
  days: number;
  /** Day-1 target, so the user sees where they start. */
  firstDay: number;
  /** Daily protein target in grams, if we know their weight. */
  proteinG: number | null;
  /** Short reasons shown under the plan, in the order they mattered (keys into the on-screen text). */
  reasons: { key: UiKey; n?: number }[];
};

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** How hard the ramp can climb for each age: older bodies get a gentler goal. */
const AGE_FACTOR: Record<AgeBand, number> = { under30: 1, "30s": 0.95, "40s": 0.85, "50s": 0.75, "60plus": 0.6 };
const GOAL_LIMIT: Record<AgeBand, number> = { under30: 150, "30s": 150, "40s": 120, "50s": 100, "60plus": 60 };

/**
 * The plan starts near what they did in the 30-second check (day 1 is about 30% of the goal) and climbs to
 * the goal on the last day. Age and reason make it gentler, never harder. Every number is clamped, so a
 * strange test result can't produce a plan that hurts someone.
 */
export function suggestPlan(p: Pick<Profile, "age" | "why" | "weightKg" | "baseline">, exercise: Exercise = "squat"): SuggestedPlan {
  const reasons: SuggestedPlan["reasons"] = [];
  const tested = p.baseline[exercise];
  const base = clamp(tested ?? 8, 3, 40);
  if (tested !== undefined) reasons.push({ key: "reason_tested", n: tested });

  const gentle = p.why === "joints" || p.why === "start";
  const days = gentle || p.age === "50s" || p.age === "60plus" ? 7 : 5;
  if (days === 7) reasons.push({ key: gentle ? "reason_7_gentle" : "reason_7_age" });

  let factor = AGE_FACTOR[p.age] * (gentle ? 0.8 : 1);
  if (p.why === "stronger") factor *= 1.1;
  const goal = clamp(round5((base / 0.3) * factor), 15, Math.min(GOAL_LIMIT[p.age], EX[exercise].cap));
  if (p.age === "50s" || p.age === "60plus") reasons.push({ key: "reason_age_soft" });
  if (p.why === "lose_weight") reasons.push({ key: "reason_lose" });

  const proteinG = p.weightKg ? Math.round(clamp(p.weightKg, 30, 200) * (p.why === "stronger" ? 1.4 : 1.2)) : null;
  if (proteinG) reasons.push({ key: "reason_protein", n: proteinG });

  return { exercise, goal, days, firstDay: round5(goal * 0.3), proteinG, reasons };
}

export function planToChallenge(s: SuggestedPlan, startedOn: string): Challenge {
  return { exercise: s.exercise, goal: s.goal, days: s.days, startedOn };
}
