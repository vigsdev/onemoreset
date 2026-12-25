import { Ema } from "../angles";
import type { Landmark } from "../landmarks";
import type { EngineEvent, EngineFrame, FormFlag, Rep, RepEngine } from "./types";

export type Measurement = {
  /** Main joint angle for this frame (e.g. knee or elbow), unsmoothed. */
  angle: number;
  /** Form metric for this frame (bigger = worse), e.g. torso lean or hip-line deviation. */
  form: number;
  /** Optional body check: hip height (image y, grows downward) and leg length, to confirm the body really moved. */
  hipY?: number;
  leg?: number;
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
  /** Bottom angle that scores full depth. Between this and `down` the depth score falls to 0.7. */
  idealDepth: number;
  /** Form metric at or below this scores full posture. Between this and `formLimit` it falls to 0.7. */
  formGood: number;
  shallowFlag: FormFlag;
  /** Returns null when the needed landmarks aren't visible. */
  measure(landmarks: Landmark[]): Measurement | null;
  /**
   * Optional starting-position check (e.g. body horizontal for push-ups). Reps only count after it has
   * held for `readyMs`; losing it for longer than `readyMs` cancels any rep in progress.
   * Stops walking or arm-swinging from being counted.
   */
  ready?(landmarks: Landmark[]): boolean;
  readyMs?: number;
  /**
   * Optional: the hips must drop at least this share of the standing leg length during a rep.
   * Stops a mis-tracked joint (a hand read as a knee) from counting as a squat.
   */
  minDrop?: number;
};

const VISIBLE_STEADY_MS = 500;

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
  private seenSince = 0;
  private baseHip: number | null = null;
  private baseLeg = 0;
  private maxDrop = 0;
  private positioned = false;
  private posSince = 0;
  private posValue: boolean | null = null;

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
    // Back in view only after a steady half second, so standing at the edge of the frame
    // doesn't flip between "can't see you" and "perfect, stay there".
    if (this.hidden) {
      if (!this.seenSince || t - this.lastSeen > 150) this.seenSince = t;
      if (t - this.seenSince >= VISIBLE_STEADY_MS) {
        this.hidden = false;
        this.seenSince = 0;
        events.push({ type: "visibility", visible: true });
      }
    }
    this.lastSeen = t;

    if (c.ready && !this.checkPosition(c.ready(landmarks), t, events)) {
      this.ema.reset();
      this.phase = "up";
      this.resetRep();
      return { angle: null, phase: this.phase, depthReached: false, events };
    }

    const a = this.ema.next(m.angle);

    // Standing baseline for the hip-drop check: learned while standing tall, so it follows the user moving around.
    let drop = 0;
    if (m.hipY !== undefined && m.leg) {
      if (this.phase === "up" && a > c.up) {
        this.baseHip = this.baseHip === null ? m.hipY : this.baseHip * 0.8 + m.hipY * 0.2;
        this.baseLeg = this.baseLeg ? this.baseLeg * 0.8 + m.leg * 0.2 : m.leg;
      }
      if (this.baseHip !== null && this.baseLeg) drop = (m.hipY - this.baseHip) / this.baseLeg;
    }
    if (a < c.attempt) this.maxDrop = Math.max(this.maxDrop, drop);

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
        const bodyMoved = !c.minDrop || this.baseHip === null || this.maxDrop >= c.minDrop;
        if (durationMs >= c.minRepMs && bodyMoved) {
          const flags: FormFlag[] = this.worstForm > c.formLimit ? [c.formFlag] : [];
          const quality = repQuality(c, this.minAngle, this.worstForm);
          const rep: Rep = { t, durationMs, minAngle: Math.round(this.minAngle), flags, quality };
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

  /** Debounced position state: it must hold (or be lost) for `readyMs` before it flips. Emits a "position" event on change. */
  private checkPosition(now: boolean, t: number, events: EngineEvent[]) {
    if (now !== this.posValue) {
      this.posValue = now;
      this.posSince = t;
    }
    if (now !== this.positioned && t - this.posSince >= (this.cfg.readyMs ?? 400)) {
      this.positioned = now;
      events.push({ type: "position", ready: now });
    }
    return this.positioned;
  }

  private resetRep() {
    this.maxDrop = 0;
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
    this.seenSince = 0;
    this.lastSeen = 0;
    this.baseHip = null;
    this.baseLeg = 0;
    this.positioned = false;
    this.posSince = 0;
    this.posValue = null;
  }
}

/** Graded 0–100 score for one counted rep: depth × posture. A rep that barely counts with OK posture lands near 70. */
export function repQuality(c: AngleEngineConfig, minAngle: number, worstForm: number): number {
  const lerp = (x: number, from: number, to: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));
  const depth = 1 - 0.3 * lerp(minAngle, c.idealDepth, c.down);
  const posture =
    worstForm <= c.formLimit
      ? 1 - 0.3 * lerp(worstForm, c.formGood, c.formLimit)
      : Math.max(0.4, 0.7 - 0.3 * lerp(worstForm, c.formLimit, c.formLimit * 2));
  return Math.round(100 * depth * posture);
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
