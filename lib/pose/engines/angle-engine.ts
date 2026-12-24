import { Ema } from "../angles";
import type { Landmark } from "../landmarks";
import type { EngineEvent, EngineFrame, FormFlag, Rep, RepEngine } from "./types";

export type Measurement = {
  /** Main joint angle for this frame (e.g. knee or elbow), unsmoothed. */
  angle: number;
  /** Form metric for this frame (bigger = worse), e.g. torso lean or hip-line deviation. */
  form: number;
};

export type AngleEngineConfig = {
  /** Above this = top position. */
  up: number;
  /** Below this = deep enough to count. */
  down: number;
  /** Went below this but came back up before `down` = shallow attempt. */
  attempt: number;
  /** Hysteresis: once below `down`, jitter up to `down + band` still counts as the bottom. */
  band: number;
  /** Ignore reps faster than this (noise). */
  minRepMs: number;
  /** Must stay at the bottom at least this long. */
  minBottomMs: number;
  /** Landmarks hidden for longer than this = "can't see you". */
  hiddenMs: number;
  /** Worst form metric during a rep above this = form flag. */
  formLimit: number;
  formFlag: FormFlag;
  shallowFlag: FormFlag;
  /** Returns null when the needed landmarks aren't visible. */
  measure(landmarks: Landmark[]): Measurement | null;
};

/**
 * Generic top → bottom → top rep counter on a single joint angle.
 * Squats use the knee, push-ups the elbow; each exercise only supplies thresholds and `measure`.
 */
export class AngleRepEngine implements RepEngine {
  count = 0;
  private phase: "up" | "down" = "up";
  private ema = new Ema(0.45);
  private repStart = 0;
  private bottomSince = 0;
  private minAngle = 180;
  private worstForm = 0;
  private lastSeen = 0;
  private hidden = false;

  constructor(private cfg: AngleEngineConfig) {}

  update(landmarks: Landmark[], t: number): EngineFrame {
    const c = this.cfg;
    const events: EngineEvent[] = [];
    const m = landmarks.length ? c.measure(landmarks) : null;

    if (!m) {
      if (!this.hidden && t - this.lastSeen > c.hiddenMs) {
        this.hidden = true;
        events.push({ type: "visibility", visible: false });
      }
      return { angle: null, phase: this.phase, depthReached: false, events };
    }
    this.lastSeen = t;
    if (this.hidden) {
      this.hidden = false;
      events.push({ type: "visibility", visible: true });
    }

    const a = this.ema.next(m.angle);

    if (this.phase === "up") {
      if (a < c.attempt && this.minAngle === 180) this.repStart = t;
      if (a < c.attempt) {
        this.minAngle = Math.min(this.minAngle, a);
        this.worstForm = Math.max(this.worstForm, m.form);
      }
      if (a < c.down && !this.bottomSince) this.bottomSince = t;
      if (this.bottomSince && t - this.bottomSince >= c.minBottomMs) {
        this.phase = "down";
      } else if (a > c.down + c.band) {
        this.bottomSince = 0;
      }
      if (a > c.up && this.minAngle < c.attempt) {
        events.push({ type: "form", flag: c.shallowFlag });
        this.resetRep();
      }
    } else {
      this.minAngle = Math.min(this.minAngle, a);
      this.worstForm = Math.max(this.worstForm, m.form);
      if (a > c.up) {
        const durationMs = t - this.repStart;
        if (durationMs >= c.minRepMs) {
          const flags: FormFlag[] = this.worstForm > c.formLimit ? [c.formFlag] : [];
          const rep: Rep = { t, durationMs, minAngle: Math.round(this.minAngle), flags };
          this.count++;
          events.push({ type: "rep", count: this.count, rep });
          for (const flag of flags) events.push({ type: "form", flag });
        }
        this.phase = "up";
        this.resetRep();
      }
    }

    return { angle: a, phase: this.phase, depthReached: a < c.down, events };
  }

  private resetRep() {
    this.minAngle = 180;
    this.worstForm = 0;
    this.bottomSince = 0;
  }

  reset() {
    this.count = 0;
    this.phase = "up";
    this.ema.reset();
    this.resetRep();
    this.hidden = false;
    this.lastSeen = 0;
  }
}

/** Average of `fn` over the sides (left/right) where all landmarks in the side are visible. */
export function bothSides(
  l: Landmark[],
  sides: number[][],
  isVisible: (p: Landmark | undefined) => boolean,
  fn: (side: number[]) => number,
): number | null {
  const ok = sides.filter(s => s.every(i => isVisible(l[i])));
  if (!ok.length) return null;
  return ok.reduce((sum, s) => sum + fn(s), 0) / ok.length;
}
