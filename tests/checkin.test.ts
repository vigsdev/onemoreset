import { describe, expect, it } from "vitest";
import { adjustTarget } from "@/lib/progress/checkin";
import { streak, type WorkoutRecord } from "@/lib/progress/plan";

describe("adjustTarget", () => {
  it("rests on pain, whatever the plan says", () => {
    expect(adjustTarget("pain", 60, 100, 1)).toEqual({ target: 0, rest: true, why: "rest" });
  });

  it("goes easier when tired or sore, never above the plan", () => {
    expect(adjustTarget("tired", 50, 100, 1).target).toBe(30);
    expect(adjustTarget("sore", 50, 100, 1).target).toBe(25);
    expect(adjustTarget("tired", 5, 100, 1).target).toBe(5);
  });

  it("keeps a busy day to one quick set", () => {
    expect(adjustTarget("busy", 45, 100, 1)).toMatchObject({ target: 10, why: "quick" });
    expect(adjustTarget("busy", 8, 100, 1).target).toBe(8);
  });

  it("adds a little when great, but not past the goal", () => {
    expect(adjustTarget("great", 40, 100, 1)).toMatchObject({ target: 45, why: "up" });
    expect(adjustTarget("great", 95, 100, 1).target).toBe(100);
    expect(adjustTarget("great", 100, 100, 1)).toMatchObject({ target: 100, why: "same" });
  });

  it("eases back in after 3+ days off, even when feeling great", () => {
    expect(adjustTarget("great", 50, 100, 4)).toMatchObject({ target: 40, why: "back_easy" });
    expect(adjustTarget("okay", 50, 100, 3).target).toBe(40);
    expect(adjustTarget("okay", 50, 100, null)).toMatchObject({ target: 50, why: "same" });
  });
});

describe("streak with rest-day walks", () => {
  const w = (d: string): WorkoutRecord => ({ at: `${d}T10:00:00`, exercise: "squat", lang: "ta-IN", sets: [], totalReps: 10, formScore: 80, bonusSets: 0 });
  it("a walk on a pain day keeps the streak", () => {
    const now = new Date("2026-12-27T18:00:00");
    expect(streak([w("2026-12-25"), w("2026-12-27")], now)).toBe(1);
    expect(streak([w("2026-12-25"), w("2026-12-27")], now, ["2026-12-26"])).toBe(3);
  });
});
