import { describe, expect, it } from "vitest";
import { buildSession, dayCap, sessionMinutes } from "@/lib/progress/session";

const young = { age: "under30", why: "stronger" } as const;

describe("buildSession", () => {
  it("never adds more of the main exercise once its target is hit", () => {
    for (const minutes of [10, 15, 20] as const) {
      const old = { ...young, age: "50s" as const, why: "joints" as const, minutes };
      for (const w of [{ ...young, minutes }, old]) expect(buildSession(w, "squat", 0).map(b => b.exercise)).not.toContain("squat");
    }
  });

  it("5 minutes is the main exercise only", () => {
    expect(buildSession({ ...young, minutes: 5 }, "squat", 30).map(b => b.role)).toEqual(["main"]);
  });

  it("starts with a warm-up at 10 and has a finisher at 15", () => {
    expect(buildSession({ ...young, minutes: 10 }, "squat", 30)[0]).toMatchObject({ exercise: "jack", role: "warmup" });
    expect(buildSession({ ...young, minutes: 15 }, "squat", 30).map(b => b.role)).toContain("finisher");
  });

  it("never goes over the minutes picked", () => {
    for (const minutes of [10, 15, 20] as const)
      for (const left of [10, 30, 60]) expect(sessionMinutes(buildSession({ ...young, minutes }, "squat", left))).toBeLessThanOrEqual(minutes);
  });

  it("keeps warm-ups and finishers in proportion to the main exercise", () => {
    for (const b of buildSession({ ...young, minutes: 20 }, "squat", 10).filter(b => b.role !== "main"))
      expect(b.sets * b.reps).toBeLessThanOrEqual(dayCap(b.exercise, 10));
  });

  it("grows toward the minutes picked as the main target grows", () => {
    const early = sessionMinutes(buildSession({ ...young, minutes: 15 }, "squat", 10));
    const later = sessionMinutes(buildSession({ ...young, minutes: 15 }, "squat", 45));
    expect(later).toBeGreaterThan(early);
    expect(later).toBeGreaterThanOrEqual(11);
  });

  it("never changes the main exercise to fill time", () => {
    expect(buildSession({ ...young, minutes: 20 }, "squat", 10).find(b => b.role === "main")).toMatchObject({ sets: 1, reps: 10 });
  });

  it("no push-ups for knees and back, or 60+: chair stands instead", () => {
    expect(buildSession({ age: "40s", why: "joints", minutes: 15 }, "squat", 20).at(-1)).toMatchObject({ exercise: "chair" });
    expect(buildSession({ age: "60plus", why: "active", minutes: 15 }, "squat", 20).at(-1)).toMatchObject({ exercise: "chair" });
  });

  it("follows the check-in", () => {
    expect(buildSession({ ...young, minutes: 20 }, "squat", 30, "pain")).toEqual([]);
    expect(buildSession({ ...young, minutes: 20 }, "squat", 10, "busy").map(b => b.role)).toEqual(["main"]);
    expect(buildSession({ ...young, minutes: 20 }, "squat", 20, "tired").map(b => b.role)).toEqual(["warmup", "main"]);
  });

  it("drops the main block once today's target is hit", () => {
    expect(buildSession({ ...young, minutes: 15 }, "squat", 0).map(b => b.role)).not.toContain("main");
  });

  it("an empty session takes 0 minutes", () => {
    expect(sessionMinutes([])).toBe(0);
  });
});
