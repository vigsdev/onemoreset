import { describe, expect, it } from "vitest";
import { angle } from "@/lib/pose/angles";
import { LM } from "@/lib/pose/landmarks";
import { SquatEngine } from "@/lib/pose/engines/squat";
import type { EngineEvent } from "@/lib/pose/engines/types";
import { fakeKneeFrame, squatFrame, squatRep, sweep } from "./pose-fixtures";

const clocks = new WeakMap<SquatEngine, number>();

function run(angles: number[], opts: { lean?: number; visibility?: number } = {}, engine = new SquatEngine()) {
  const events: EngineEvent[] = [];
  let t = clocks.get(engine) ?? 1000;
  for (const a of angles) {
    t += 33;
    clocks.set(engine, t);
    events.push(...engine.update(squatFrame(a, opts.lean ?? 20, opts.visibility), t).events);
  }
  return { engine, events };
}

describe("fixtures", () => {
  it("builds frames with the requested knee angle", () => {
    for (const deg of [175, 120, 90]) {
      const f = squatFrame(deg);
      expect(angle(f[LM.leftHip], f[LM.leftKnee], f[LM.leftAnkle])).toBeCloseTo(deg, 5);
    }
  });
});

describe("SquatEngine", () => {
  it("counts one clean squat", () => {
    const { engine, events } = run(squatRep());
    expect(engine.count).toBe(1);
    expect(events.filter(e => e.type === "form")).toHaveLength(0);
  });

  it("counts 10 squats in a row", () => {
    const angles = Array.from({ length: 10 }, () => squatRep()).flat();
    expect(run(angles).engine.count).toBe(10);
  });

  it("does not count a shallow squat and says go lower", () => {
    const { engine, events } = run(squatRep(125));
    expect(engine.count).toBe(0);
    expect(events).toContainEqual({ type: "form", flag: "go_lower" });
  });

  it("does not double-count jitter around the bottom", () => {
    const jitter = Array.from({ length: 30 }, (_, i) => (i % 2 ? 95 : 112));
    const angles = [...sweep(175, 95, 600), ...jitter, ...sweep(95, 175, 600), ...sweep(175, 175, 300)];
    expect(run(angles).engine.count).toBe(1);
  });

  it("flags too much forward lean as chest up", () => {
    const { engine, events } = run(squatRep(), { lean: 65 });
    expect(engine.count).toBe(1);
    expect(events).toContainEqual({ type: "form", flag: "chest_up" });
  });

  it("ignores a too-fast bounce", () => {
    const angles = [...sweep(175, 90, 100), ...sweep(90, 90, 120), ...sweep(90, 175, 100), ...sweep(175, 175, 200)];
    expect(run(angles).engine.count).toBe(0);
  });

  it("reports when the body goes out of view and comes back", () => {
    const engine = new SquatEngine();
    run(sweep(175, 175, 300), {}, engine);
    const hidden = run(sweep(175, 175, 900), { visibility: 0.1 }, engine);
    expect(hidden.events).toContainEqual({ type: "visibility", visible: false });
    const flash = run(sweep(175, 175, 200), {}, engine);
    expect(flash.events).not.toContainEqual({ type: "visibility", visible: true }); // a flicker at the frame edge
    const back = run(sweep(175, 175, 600), {}, engine);
    expect(back.events).toContainEqual({ type: "visibility", visible: true });
  });

  it("ignores flickering in and out at the edge of the frame", () => {
    const engine = new SquatEngine();
    run(sweep(175, 175, 300), {}, engine);
    run(sweep(175, 175, 900), { visibility: 0.1 }, engine);
    const events = [];
    for (let i = 0; i < 6; i++) {
      events.push(...run(sweep(175, 175, 200), {}, engine).events);
      events.push(...run(sweep(175, 175, 200), { visibility: 0.1 }, engine).events);
    }
    expect(events.filter(e => e.type === "visibility" && e.visible)).toHaveLength(0);
  });

  it("does not count a knee that bends while the hips stay put (a hand read as a knee)", () => {
    const engine = new SquatEngine();
    let t = 1000;
    const angle = (f: ReturnType<typeof fakeKneeFrame>) => {
      const k = f[LM.leftKnee], h = f[LM.leftHip], a = f[LM.leftAnkle];
      const v1 = [h.x - k.x, h.y - k.y], v2 = [a.x - k.x, a.y - k.y];
      return (Math.acos((v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2))) * 180) / Math.PI;
    };
    expect(angle(fakeKneeFrame(90))).toBeCloseTo(90, 3);
    for (const a of [...sweep(175, 175, 500), ...Array.from({ length: 4 }, () => squatRep()).flat()])
      engine.update(fakeKneeFrame(a), (t += 33));
    expect(engine.count).toBe(0);
  });

  it("still counts real squats after standing for a while", () => {
    const engine = new SquatEngine();
    let t = 1000;
    for (const a of [...sweep(175, 175, 1000), ...Array.from({ length: 3 }, () => squatRep(100)).flat()])
      engine.update(squatFrame(a), (t += 33));
    expect(engine.count).toBe(3);
  });
});
