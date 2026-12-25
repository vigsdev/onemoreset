import { describe, expect, it } from "vitest";
import { summarizeSet, workoutFormScore } from "@/lib/workout/stats";
import { fallbackDecision } from "@/lib/workout/decide";
import type { Rep } from "@/lib/pose/engines/types";

const rep = (durationMs: number, flags: Rep["flags"] = [], minAngle = 90, quality = flags.length ? 75 : 100): Rep => ({
  t: 0,
  durationMs,
  minAngle,
  flags,
  quality,
});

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

  it("counts shallow attempts against the form score", () => {
    const s = summarizeSet([rep(1000, [], 90, 90), rep(1000, [], 90, 90)], 2, 1);
    expect(s.formScore).toBe(73); // (90 + 90 + 40) / 3
    expect(s.shallow).toBe(1);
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
    const tired = summarizeSet([rep(1000), rep(1000), rep(2000, ["chest_up"], 100, 60), rep(2200, ["chest_up"], 104, 50)], 4);
    const req = { exercise: "squat" as const, setNumber: 1, totalSets: 3 };
    expect(fallbackDecision({ ...req, stats: fresh }).push).toBeGreaterThan(0.7);
    expect(fallbackDecision({ ...req, stats: tired }).push).toBeLessThan(0.4);
  });
});

describe("repQuality", () => {
  it("grades depth and posture instead of pass/fail", async () => {
    const { repQuality } = await import("@/lib/pose/engines/angle-engine");
    const { SQUAT } = await import("@/lib/pose/engines/squat");
    expect(repQuality(SQUAT, 85, 20)).toBe(100); // deep, upright
    expect(repQuality(SQUAT, 104, 20)).toBeLessThan(75); // barely counted
    expect(repQuality(SQUAT, 90, 50)).toBeLessThan(80); // deep but leaning a lot
    expect(repQuality(SQUAT, 104, 70)).toBeLessThan(60); // shallow and leaning
  });
});
