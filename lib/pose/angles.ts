import type { Landmark } from "./landmarks";

/** Angle ABC in degrees (0–180), with B as the vertex. Uses image x/y only. */
export function angle(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
}

/** Angle of the segment from `lower` to `upper` away from vertical, in degrees (0 = straight up). */
export function leanFromVertical(upper: Landmark, lower: Landmark): number {
  const dx = Math.abs(upper.x - lower.x);
  const dy = lower.y - upper.y; // image y grows downward
  return (Math.atan2(dx, Math.max(dy, 1e-6)) * 180) / Math.PI;
}

export const visible = (l: Landmark | undefined, min = 0.5) => !!l && (l.visibility ?? 1) >= min;

/** Exponential moving average helper for smoothing a noisy signal. */
export class Ema {
  private v: number | null = null;
  constructor(private alpha = 0.4) {}
  next(x: number): number {
    this.v = this.v === null ? x : this.alpha * x + (1 - this.alpha) * this.v;
    return this.v;
  }
  reset() {
    this.v = null;
  }
}
