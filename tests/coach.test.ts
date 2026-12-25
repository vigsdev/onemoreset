import { describe, expect, it } from "vitest";
import { CoachBrain, type Utterance } from "@/lib/coach/brain";
import { SpeechQueue } from "@/lib/coach/queue";
import type { EngineEvent } from "@/lib/pose/engines/types";

const rep = (count: number): EngineEvent => ({
  type: "rep",
  count,
  rep: { t: 0, durationMs: 1500, minAngle: 90, flags: [], quality: 100 },
});
const ids = (us: Utterance[]) => us.map(u => (u.kind === "count" ? u.n : u.kind === "line" ? u.id : "custom"));

describe("CoachBrain", () => {
  it("counts every rep and adds cues near the end of a set", () => {
    const b = new CoachBrain({ targetReps: 10 });
    const said = Array.from({ length: 10 }, (_, i) => ids(b.onEvent(rep(i + 1), i * 2000)));
    expect(said[4]).toEqual([5, "halfway"]);
    expect(said[6]).toEqual([7, "three_more"]);
    expect(said[8]).toEqual([9, "last_one"]);
    expect(said[9]).toEqual([10, "set_done"]);
    expect(said[0]).toEqual([1]);
  });

  it("stays quiet after the set is done until a new set starts", () => {
    const b = new CoachBrain({ targetReps: 3 });
    [1, 2, 3].forEach(n => b.onEvent(rep(n), n));
    expect(b.onEvent(rep(4), 10)).toEqual([]);
    b.newSet();
    expect(ids(b.onEvent(rep(1), 20))).toEqual([1]);
  });

  it("does not repeat the same form cue within the cooldown", () => {
    const b = new CoachBrain({ targetReps: 10, formCooldownMs: 4000 });
    const f: EngineEvent = { type: "form", flag: "chest_up" };
    expect(ids(b.onEvent(f, 0))).toEqual(["chest_up"]);
    expect(b.onEvent(f, 2000)).toEqual([]);
    expect(ids(b.onEvent(f, 4500))).toEqual(["chest_up"]);
  });

  it("picks the one-more-set line from Prism's probabilities", () => {
    expect(ids(CoachBrain.decisionLines(0.82, 0.1))).toEqual(["one_more_strong"]);
    expect(ids(CoachBrain.decisionLines(0.55, 0.1))).toEqual(["one_more_ask"]);
    expect(ids(CoachBrain.decisionLines(0.2, 0.1))).toEqual(["enough_today"]);
    expect(ids(CoachBrain.decisionLines(0.9, 0.7))).toEqual(["safety_stop"]);
  });
});

describe("SpeechQueue", () => {
  it("plays counts before encouragement", () => {
    const q = new SpeechQueue();
    q.push({ kind: "line", id: "keep_going", priority: 2 }, 0);
    q.push({ kind: "line", id: "chest_up", priority: 1 }, 0);
    q.push({ kind: "count", n: 4, priority: 0 }, 0);
    expect(q.next(10)).toMatchObject({ kind: "count", n: 4 });
  });

  it("a new count replaces a waiting older count and drops waiting cues", () => {
    const q = new SpeechQueue();
    q.push({ kind: "count", n: 3, priority: 0 }, 0);
    q.push({ kind: "line", id: "chest_up", priority: 1 }, 0);
    q.push({ kind: "count", n: 4, priority: 0 }, 100);
    expect(q.next(110)).toMatchObject({ kind: "count", n: 4 });
    expect(q.next(110)).toBeUndefined();
  });

  it("keeps set_done when the final count arrives", () => {
    const q = new SpeechQueue();
    q.push({ kind: "count", n: 10, priority: 0 }, 0);
    q.push({ kind: "line", id: "set_done", priority: 0 }, 0);
    expect(q.next(1)).toMatchObject({ n: 10 });
    expect(q.next(1)).toMatchObject({ id: "set_done" });
  });

  it("drops stale encouragement", () => {
    const q = new SpeechQueue(1500);
    q.push({ kind: "line", id: "halfway", priority: 2 }, 0);
    expect(q.next(2000)).toBeUndefined();
  });

  it("says 'perfect, stay there' when the user is back in view after a warning", () => {
    const b = new CoachBrain({ targetReps: 10 });
    expect(ids(b.onEvent({ type: "visibility", visible: true }, 0))).toEqual([]); // never warned: stay quiet
    expect(ids(b.onEvent({ type: "visibility", visible: false }, 1000))).toEqual(["cant_see_legs"]);
    expect(ids(b.onEvent({ type: "visibility", visible: true }, 3000))).toEqual(["perfect_spot"]);
    expect(ids(b.onEvent({ type: "visibility", visible: true }, 3500))).toEqual([]); // only once
  });

  it("confirms the push-up position once, so the user knows counting started", () => {
    const b = new CoachBrain({ targetReps: 10 });
    expect(ids(b.onEvent({ type: "position", ready: true }, 0))).toEqual(["perfect_spot"]);
    expect(ids(b.onEvent({ type: "position", ready: false }, 1000))).toEqual([]);
    expect(ids(b.onEvent({ type: "position", ready: true }, 2000))).toEqual([]); // cooldown
  });
});
