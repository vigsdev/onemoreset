import { describe, expect, it } from "vitest";
import { ChairEngine } from "@/lib/pose/engines/chair";
import { JacksEngine } from "@/lib/pose/engines/jacks";
import type { EngineEvent } from "@/lib/pose/engines/types";
import { jackFrame, squatFrame, sweep } from "./pose-fixtures";

function run(engine: ChairEngine | JacksEngine, frames: ReturnType<typeof squatFrame>[]) {
  let t = 0;
  const events: EngineEvent[] = [];
  for (const f of frames) events.push(...engine.update(f, (t += 33)).events);
  return { reps: events.filter(e => e.type === "rep").length, events };
}

describe("ChairEngine", () => {
  const stand = (bottom = 95) => [...sweep(170, bottom, 900), ...sweep(bottom, bottom, 400), ...sweep(bottom, 170, 900), ...sweep(170, 170, 300)];
  it("counts sit → stand", () => {
    const frames = [...sweep(170, 170, 500), ...stand(), ...stand(), ...stand()].map(k => squatFrame(k, 35));
    expect(run(new ChairEngine(), frames).reps).toBe(3);
  });
  it("counts the first stand when starting seated", () => {
    const frames = [...sweep(95, 95, 600), ...sweep(95, 170, 900), ...sweep(170, 170, 300)].map(k => squatFrame(k, 35));
    expect(run(new ChairEngine(), frames).reps).toBe(1);
  });
  it("a half sit doesn't count and asks to sit down", () => {
    const frames = [...sweep(170, 170, 500), ...stand(132)].map(k => squatFrame(k, 35));
    const r = run(new ChairEngine(), frames);
    expect(r.reps).toBe(0);
    expect(r.events).toContainEqual({ type: "form", flag: "sit_down" });
  });
});

describe("JacksEngine", () => {
  const jack = (top = 170) => [...sweep(10, top, 300), ...sweep(top, top, 60), ...sweep(top, 10, 300), ...sweep(10, 10, 100)];
  it("counts arms down → overhead → down", () => {
    const frames = [...sweep(10, 10, 400), ...Array.from({ length: 5 }, () => jack()).flat()].map(a => jackFrame(a));
    expect(run(new JacksEngine(), frames).reps).toBe(5);
  });
  it("arms only to shoulder height don't count", () => {
    const frames = [...sweep(10, 10, 400), ...jack(95)].map(a => jackFrame(a));
    const r = run(new JacksEngine(), frames);
    expect(r.reps).toBe(0);
    expect(r.events).toContainEqual({ type: "form", flag: "arms_up" });
  });
});
