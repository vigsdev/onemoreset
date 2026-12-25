import { describe, expect, it } from "vitest";
import { basePlan } from "@/lib/progress/plan";
import { suggestPlan } from "@/lib/progress/profile";

describe("suggestPlan", () => {
  it("starts day 1 close to what the 30-second check showed", () => {
    const p = suggestPlan({ age: "under30", why: "active", baseline: { squat: 15 } });
    expect(p.firstDay).toBe(15);
    expect(p.days).toBe(5);
    expect(basePlan({ exercise: "squat", goal: p.goal, days: p.days, startedOn: "" })[0]).toBe(p.firstDay);
  });

  it("is gentler for older users and for knees and back", () => {
    const young = suggestPlan({ age: "under30", why: "active", baseline: { squat: 15 } });
    const older = suggestPlan({ age: "60plus", why: "active", baseline: { squat: 15 } });
    const joints = suggestPlan({ age: "under30", why: "joints", baseline: { squat: 15 } });
    expect(older.goal).toBeLessThan(young.goal);
    expect(older.days).toBe(7);
    expect(joints.goal).toBeLessThan(young.goal);
    expect(joints.days).toBe(7);
  });

  it("never goes past safe limits, whatever the check says", () => {
    expect(suggestPlan({ age: "under30", why: "stronger", baseline: { squat: 500 } }).goal).toBeLessThanOrEqual(150);
    expect(suggestPlan({ age: "60plus", why: "stronger", baseline: { squat: 40 } }).goal).toBeLessThanOrEqual(60);
    expect(suggestPlan({ age: "40s", why: "start", baseline: { squat: 0 } }).goal).toBeGreaterThanOrEqual(15);
  });

  it("gives a protein target only when the weight is known", () => {
    expect(suggestPlan({ age: "30s", why: "active", baseline: {} }).proteinG).toBeNull();
    expect(suggestPlan({ age: "30s", why: "active", weightKg: 70, baseline: {} }).proteinG).toBe(84);
  });
});
