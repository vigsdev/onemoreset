// The daily check-in: anna asks how you are, and today's target changes with the answer.
// The number is decided here, in plain code, so it is predictable and safe. The models only
// understand the answer (Prism) and explain the change out loud (105B).

export const FEELINGS = ["great", "okay", "tired", "sore", "busy", "pain"] as const;
export type Feeling = (typeof FEELINGS)[number];

/** What Prism reads each choice as. */
export const FEELING_MEANING: Record<Feeling, string> = {
  great: "feeling great, energetic, ready, rested",
  okay: "fine, normal, okay, so-so",
  tired: "tired, low energy, slept badly, weak, lazy",
  sore: "a mild ache, stiffness or 'a little pain' in the muscles (legs, thighs, arms), usually after the last workout. In Tamil and Hindi this is often said as 'konjam valikkudhu', 'கொஞ்சம் வலிக்குது', 'थोड़ा दर्द'",
  busy: "short on time, busy, in a hurry, only a few minutes",
  pain: "strong or sharp pain, pain in a joint (knee, back, ankle, shoulder), an injury, can't walk properly, or feeling sick, feverish, dizzy or chest pain",
};

export type CheckIn = { day: string; at: string; feeling: Feeling; transcript: string; lang: string; /** What anna said back. */ reply?: string;
  /** Rest days: when they set off on the walk, and when they came back and told anna. */
  walkStartedAt?: string;
  walkedAt?: string;
};

export type Adjusted = {
  target: number;
  /** A rest day: no workout today. */
  rest: boolean;
  /** Why, for the line under the target. */
  why: "same" | "up" | "easy" | "back_easy" | "quick" | "rest";
};

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/**
 * Today's target after the check-in.
 * `base` is the plan's target for today, `goal` the daily goal, `daysSinceLast` how long since the last workout.
 */
export function adjustTarget(feeling: Feeling, base: number, goal: number, daysSinceLast: number | null): Adjusted {
  const longGap = daysSinceLast !== null && daysSinceLast >= 3;
  switch (feeling) {
    case "pain":
      return { target: 0, rest: true, why: "rest" };
    case "busy":
      return { target: Math.min(base, 10), rest: false, why: "quick" };
    case "tired":
      return { target: Math.min(base, round5(base * 0.6)), rest: false, why: "easy" };
    case "sore":
      return { target: Math.min(base, round5(base * 0.5)), rest: false, why: "easy" };
    case "great":
      // Back after a long gap: even feeling great, ease back in first.
      if (longGap) return { target: Math.min(base, round5(base * 0.8)), rest: false, why: "back_easy" };
      {
        const up = Math.min(goal, round5(base * 1.15));
        // Small targets round back to the same number (10 × 1.15 → 10): then nothing changed, so say so.
        return base >= goal || up <= base ? { target: base, rest: false, why: "same" } : { target: up, rest: false, why: "up" };
      }
    case "okay":
      if (longGap) return { target: Math.min(base, round5(base * 0.8)), rest: false, why: "back_easy" };
      return { target: base, rest: false, why: "same" };
  }
}
