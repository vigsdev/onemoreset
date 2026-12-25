import { describe, expect, it } from "vitest";
import { buildSession, sessionMinutes } from "@/lib/progress/session";

const young = { age: "under30", why: "stronger" } as const;

describe("buildSession", () => {
  it("5 minutes is the main exercise only", () => {
    expect(buildSession({ ...young, minutes: 5 }, "squat", 30).map(b => b.role)).toEqual(["main"]);
  });

  it("adds a warm-up at 10 and a finisher at 15", () => {
    expect(buildSession({ ...young, minutes: 10 }, "squat", 30).map(b => b.exercise)).toEqual(["jack", "squat"]);
    expect(buildSession({ ...young, minutes: 15 }, "squat", 30).map(b => b.exercise)).toEqual(["jack", "squat", "pushup"]);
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
    expect(buildSession({ ...young, minutes: 15 }, "squat", 0).map(b => b.role)).toEqual(["warmup", "finisher"]);
  });

  it("estimates time in minutes, roughly matching the choice", () => {
    expect(sessionMinutes(buildSession({ ...young, minutes: 10 }, "squat", 30))).toBeLessThanOrEqual(10);
    expect(sessionMinutes(buildSession({ ...young, minutes: 15 }, "squat", 30))).toBeLessThanOrEqual(15);
    expect(sessionMinutes([])).toBe(0);
  });
});
