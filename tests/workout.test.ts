import { describe, expect, it } from "vitest";
import { summarizeSet, workoutFormScore } from "@/lib/workout/stats";
import { fallbackDecision } from "@/lib/workout/decide";
import type { Rep } from "@/lib/pose/engines/types";

const rep = (durationMs: number, flags: Rep["flags"] = [], minAngle = 90): Rep => ({ t: 0, durationMs, minAngle, flags });

describe("summarizeSet", () => {
  it("computes tempo slowdown, form score and flag counts", () => {
    const reps = [rep(1000), rep(1000), rep(1000), rep(1200), rep(1500, ["chest_up"]), rep(1800, ["chest_up"])];
    const s = summarizeSet(reps, 10);
    expect(s.reps).toBe(6);
    expect(s.slowdown).toBe(1.5); // last 3 avg 1500 / first 3 avg 1000
    expect(s.formScore).toBe(92); // (4×100 + 2×75) / 6
    expect(s.flags).toEqual({ chest_up: 2 });
    expect(s.avgDepth).toBe(90);
  });

  it("handles an empty set", () => {
    expect(summarizeSet([], 10)).toMatchObject({ reps: 0, formScore: 0, slowdown: 1 });
  });

  it("weights the workout form score by reps", () => {
    const a = summarizeSet([rep(1000), rep(1000)], 2); // 100
    const b = summarizeSet([rep(1000, ["go_lower"]), rep(1000, ["go_lower"])], 2); // 75
    expect(workoutFormScore([a, b])).toBe(88);
  });
});

describe("fallbackDecision", () => {
  it("pushes a fresh user and holds back a tired one", () => {
    const fresh = summarizeSet([rep(1000), rep(1000), rep(1000), rep(1000)], 4);
    const tired = summarizeSet([rep(1000), rep(1000), rep(2000, ["chest_up"]), rep(2200, ["chest_up", "go_lower"])], 4);
    const req = { exercise: "squat" as const, setNumber: 1, totalSets: 3 };
    expect(fallbackDecision({ ...req, stats: fresh }).push).toBeGreaterThan(0.7);
    expect(fallbackDecision({ ...req, stats: tired }).push).toBeLessThan(0.4);
  });
});
