import type { EngineEvent, FormFlag } from "../pose/engines/types";
import type { LineId } from "./lines";

// Decides what the coach says, from rep-engine events. Pure logic, no audio:
// the audio queue plays whatever this returns.

export type Utterance =
  | { kind: "count"; n: number; priority: 0 }
  /** `cut`: a rep count may cut this line short, so the counting never goes quiet (e.g. "ten seconds left"). */
  | { kind: "line"; id: LineId; priority: 0 | 1 | 2; cut?: boolean }
  /** A line written and spoken live (105B + Bulbul), e.g. a personal greeting. `url` is a data: URL. */
  | { kind: "custom"; url: string; priority: 0 | 1 | 2 };

/** 0 = must say now (counts), 1 = form cues and warnings, 2 = encouragement (droppable). */
const line = (id: LineId, priority: 0 | 1 | 2): Utterance => ({ kind: "line", id, priority });

const FORM_LINE: Record<FormFlag, LineId> = {
  chest_up: "chest_up",
  go_lower: "go_lower",
  back_straight: "back_straight",
  arms_up: "arms_up",
  sit_down: "sit_down",
};

export type BrainOptions = {
  targetReps: number;
  /** Don't repeat the same form cue more often than this. */
  formCooldownMs?: number;
  visibilityCooldownMs?: number;
};

export class CoachBrain {
  private lastSaid = new Map<string, number>();
  private setDone = false;
  private warnedHidden = false;
  constructor(private opts: BrainOptions) {}

  onEvent(e: EngineEvent, now: number): Utterance[] {
    const { targetReps } = this.opts;
    if (e.type === "rep") {
      if (this.setDone) return [];
      const n = e.count;
      const out: Utterance[] = [{ kind: "count", n, priority: 0 }];
      if (n >= targetReps) {
        this.setDone = true;
        out.push(line("set_done", 0));
      } else if (n === targetReps - 1) out.push(line("last_one", 2));
      else if (n === targetReps - 3 && targetReps >= 6) out.push(line("three_more", 2));
      else if (targetReps >= 8 && n === Math.ceil(targetReps / 2)) out.push(line("halfway", 2));
      return out;
    }
    if (e.type === "form") {
      return this.cooldown(`form:${e.flag}`, now, this.opts.formCooldownMs ?? 4000)
        ? [line(FORM_LINE[e.flag], 1)]
        : [];
    }
    if (e.type === "visibility" && !e.visible) {
      if (!this.cooldown("hidden", now, this.opts.visibilityCooldownMs ?? 6000)) return [];
      this.warnedHidden = true;
      return [line("cant_see_legs", 1)];
    }
    // Back in full view after a warning: tell them they're in the right spot, so they stop moving.
    if (e.type === "visibility" && e.visible && this.warnedHidden) {
      this.warnedHidden = false;
      return this.cooldown("found", now, 4000) ? [line("perfect_spot", 1)] : [];
    }
    // Push-ups: got into the plank, so counting starts now.
    if (e.type === "position" && e.ready && !this.setDone) {
      return this.cooldown("position", now, 8000) ? [line("perfect_spot", 1)] : [];
    }
    return [];
  }

  /** What to say after Prism scores "one more set?" (push = probability 0–1). */
  static decisionLines(push: number, safety: number): Utterance[] {
    if (safety >= 0.5) return [line("safety_stop", 0)];
    if (push >= 0.7) return [line("one_more_strong", 0)];
    if (push >= 0.4) return [line("one_more_ask", 0)];
    return [line("enough_today", 0)];
  }

  get isSetDone() {
    return this.setDone;
  }

  newSet(targetReps = this.opts.targetReps) {
    this.opts.targetReps = targetReps;
    this.setDone = false;
    this.lastSaid.clear();
    this.warnedHidden = false;
  }

  private cooldown(key: string, now: number, ms: number) {
    const last = this.lastSaid.get(key);
    if (last !== undefined && now - last < ms) return false;
    this.lastSaid.set(key, now);
    return true;
  }
}
