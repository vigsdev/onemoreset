import type { Landmark } from "../landmarks";

export type FormFlag = "chest_up" | "go_lower" | "back_straight" | "arms_up" | "sit_down";

export type Rep = {
  t: number;
  durationMs: number;
  minAngle: number;
  flags: FormFlag[];
  /** 0–100: depth (how far past the counting line) × posture (lean or hip line). */
  quality: number;
};

export type EngineEvent =
  | { type: "rep"; count: number; rep: Rep }
  | { type: "form"; flag: FormFlag }
  | { type: "visibility"; visible: boolean }
  /** In / out of the starting position (only for exercises with a position check, e.g. push-ups). */
  | { type: "position"; ready: boolean };

export type EngineFrame = {
  /** Main joint angle shown on screen (e.g. knee for squats), smoothed. null when not visible. */
  angle: number | null;
  phase: "up" | "down";
  /** True when the angle is deep enough to count (drives the green angle chip). */
  depthReached: boolean;
  events: EngineEvent[];
};

export interface RepEngine {
  readonly count: number;
  update(landmarks: Landmark[], tMs: number): EngineFrame;
  reset(): void;
}
