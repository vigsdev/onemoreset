import { describe, expect, it } from "vitest";
import { basePlan, dayKey, splitTarget, streak, summary, todayTarget, type Challenge, type WorkoutRecord } from "@/lib/progress/plan";

const day = (s: string, h = 9) => new Date(`${s}T${String(h).padStart(2, "0")}:00:00`);
const w = (date: string, totalReps: number, exercise: WorkoutRecord["exercise"] = "squat"): WorkoutRecord => ({
  at: day(date).toISOString(),
  exercise,
  lang: "ta-IN",
  sets: [{ reps: totalReps, formScore: 80 }],
  totalReps,
  formScore: 80,
  bonusSets: 0,
});
const c: Challenge = { exercise: "squat", goal: 100, days: 5, startedOn: "2026-12-25" };

describe("goal plan", () => {
  it("ramps from about 30% to the full goal", () => {
    expect(basePlan(c)).toEqual([30, 50, 65, 85, 100]);
  });

  it("follows the plan when yesterday went well", () => {
    expect(todayTarget(c, [w("2026-12-25", 30)], day("2026-12-26"))).toBe(50);
  });

  it("steps up gently from what was done when yesterday fell short", () => {
    expect(todayTarget(c, [w("2026-12-25", 30), w("2026-12-26", 20)], day("2026-12-27"))).toBe(50);
    expect(todayTarget(c, [w("2026-12-25", 30)], day("2026-12-27"))).toBe(50); // missed a day
  });

  it("holds the goal after the last day, and eases back in after a break", () => {
    expect(todayTarget(c, [w("2027-01-01", 100)], day("2027-01-02"))).toBe(100);
    expect(todayTarget(c, [w("2026-12-29", 100)], day("2027-01-02"))).toBe(50);
  });

  it("splits a target into easy sets", () => {
    expect(splitTarget(3)).toEqual({ sets: 1, reps: 3 });
    expect(splitTarget(30)).toEqual({ sets: 3, reps: 10 });
    expect(splitTarget(50)).toEqual({ sets: 3, reps: 17 });
    expect(splitTarget(100)).toEqual({ sets: 5, reps: 20 });
  });
});

describe("streak and summary", () => {
  it("counts consecutive days, today or ending yesterday", () => {
    const ws = [w("2026-12-23", 10), w("2026-12-24", 10), w("2026-12-25", 10)];
    expect(streak(ws, day("2026-12-25", 20))).toBe(3);
    expect(streak(ws, day("2026-12-26", 8))).toBe(3); // today not done yet
    expect(streak(ws, day("2026-12-27", 8))).toBe(0); // missed yesterday
  });

  it("summarizes what the anna should know", () => {
    const s = summary(
      { workouts: [w("2026-12-25", 30), w("2026-12-26", 10, "pushup")], meals: [], challenge: c, promise: { at: day("2026-12-26").toISOString(), exercise: "squat", lang: "ta-IN" } },
      day("2026-12-26", 18),
      "squat",
    );
    expect(s).toMatchObject({ doneToday: 0, yesterday: 30, streak: 2, promisedToday: true, daysSinceLast: 1, workoutsToday: 0 });
    expect(s.challenge).toMatchObject({ day: 2, target: 50, best: 30 });
    expect(dayKey(day("2026-12-26", 23))).toBe("2026-12-26");
  });
});
