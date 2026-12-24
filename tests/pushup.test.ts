import { describe, expect, it } from "vitest";
import { angle } from "@/lib/pose/angles";
import { LM } from "@/lib/pose/landmarks";
import { PushupEngine } from "@/lib/pose/engines/pushup";
import type { EngineEvent } from "@/lib/pose/engines/types";
import { pushupFrame, pushupRep } from "./pose-fixtures";

function run(angles: number[], bend = 0) {
  const engine = new PushupEngine();
  const events: EngineEvent[] = [];
  let t = 1000;
  for (const a of angles) events.push(...engine.update(pushupFrame(a, bend), (t += 33)).events);
  return { engine, events };
}

describe("push-up fixtures", () => {
  it("builds frames with the requested elbow angle and body bend", () => {
    const f = pushupFrame(90, 30);
    expect(angle(f[LM.leftShoulder], f[LM.leftElbow], f[LM.leftWrist])).toBeCloseTo(90, 5);
    expect(180 - angle(f[LM.leftShoulder], f[LM.leftHip], f[LM.leftAnkle])).toBeCloseTo(30, 5);
  });
});

describe("PushupEngine", () => {
  it("counts clean push-ups with no form flags", () => {
    const { engine, events } = run(Array.from({ length: 5 }, () => pushupRep()).flat());
    expect(engine.count).toBe(5);
    expect(events.filter(e => e.type === "form")).toHaveLength(0);
  });

  it("does not count a half push-up and says go lower", () => {
    const { engine, events } = run(pushupRep(115));
    expect(engine.count).toBe(0);
    expect(events).toContainEqual({ type: "form", flag: "go_lower" });
  });

  it("flags sagging hips as back straight", () => {
    const { engine, events } = run(pushupRep(), 35);
    expect(engine.count).toBe(1);
    expect(events).toContainEqual({ type: "form", flag: "back_straight" });
  });
});
