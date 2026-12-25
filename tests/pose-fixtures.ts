import { LM, type Landmark } from "@/lib/pose/landmarks";

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Builds a 33-landmark frame (side view) where the knee angle is exactly `kneeDeg`
 * and the torso leans `leanDeg` from vertical. Image coords: y grows downward.
 */
export function squatFrame(kneeDeg: number, leanDeg = 20, visibility = 0.99): Landmark[] {
  const L = 0.2, T = 0.25;
  const knee = { x: 0.5, y: 0.7 };
  const ankle = { x: 0.5, y: knee.y + L };
  const hip = { x: knee.x + L * Math.sin(rad(kneeDeg)), y: knee.y + L * Math.cos(rad(kneeDeg)) };
  const shoulder = { x: hip.x + T * Math.sin(rad(leanDeg)), y: hip.y - T * Math.cos(rad(leanDeg)) };
  const frame: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, p: { x: number; y: number }) => (frame[i] = { ...p, visibility });
  for (const [s, h, k, a] of [
    [LM.leftShoulder, LM.leftHip, LM.leftKnee, LM.leftAnkle],
    [LM.rightShoulder, LM.rightHip, LM.rightKnee, LM.rightAnkle],
  ]) {
    set(s, shoulder); set(h, hip); set(k, knee); set(a, ankle);
  }
  return frame;
}

/** Linear sweep of knee angles, one frame every `stepMs` (30 fps by default). */
export function sweep(from: number, to: number, ms: number, stepMs = 33): number[] {
  const n = Math.max(1, Math.round(ms / stepMs));
  return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);
}

/** One full squat: stand → down → hold → up → stand. */
export function squatRep(bottom = 85, downMs = 700, holdMs = 200, upMs = 700): number[] {
  return [...sweep(175, bottom, downMs), ...sweep(bottom, bottom, holdMs), ...sweep(bottom, 175, upMs), ...sweep(175, 175, 300)];
}

/**
 * Push-up frame (side view): elbow angle exactly `elbowDeg`; the body line bends `bendDeg`
 * at the hip (0 = straight plank, positive = hips sagging).
 */
export function pushupFrame(elbowDeg: number, bendDeg = 0, visibility = 0.99): Landmark[] {
  const U = 0.12; // upper arm and forearm length
  const shoulder = { x: 0.3, y: 0.5 };
  const elbow = { x: shoulder.x, y: shoulder.y + U }; // upper arm straight down
  // Forearm at elbowDeg from the upper arm (which points up from the elbow).
  const wrist = { x: elbow.x + U * Math.sin(rad(elbowDeg)), y: elbow.y - U * Math.cos(rad(elbowDeg)) };
  const B = 0.25;
  const hip = { x: shoulder.x + B, y: shoulder.y };
  const ankle = { x: hip.x + B * Math.cos(rad(bendDeg)), y: hip.y - B * Math.sin(rad(bendDeg)) };
  const frame: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, p: { x: number; y: number }) => (frame[i] = { ...p, visibility });
  for (const [s, e, w, h, a] of [
    [LM.leftShoulder, LM.leftElbow, LM.leftWrist, LM.leftHip, LM.leftAnkle],
    [LM.rightShoulder, LM.rightElbow, LM.rightWrist, LM.rightHip, LM.rightAnkle],
  ]) {
    set(s, shoulder); set(e, elbow); set(w, wrist); set(h, hip); set(a, ankle);
  }
  return frame;
}

/** One full push-up: top → down → hold → up → top. */
export function pushupRep(bottom = 75, downMs = 600, holdMs = 150, upMs = 600): number[] {
  return [...sweep(170, bottom, downMs), ...sweep(bottom, bottom, holdMs), ...sweep(bottom, 170, upMs), ...sweep(170, 170, 300)];
}

/** Standing upright with the elbow at elbowDeg, like arms swinging while walking toward the camera. */
export function standingArmFrame(elbowDeg: number): Landmark[] {
  const f = pushupFrame(elbowDeg);
  for (const [s, h, a] of [
    [LM.leftShoulder, LM.leftHip, LM.leftAnkle],
    [LM.rightShoulder, LM.rightHip, LM.rightAnkle],
  ]) {
    f[h] = { ...f[h], x: f[s].x, y: f[s].y + 0.25 };
    f[a] = { ...f[a], x: f[s].x, y: f[s].y + 0.5 };
  }
  return f;
}

/**
 * Standing still while the tracked knee point jumps sideways (e.g. a hand read as a knee): the knee angle
 * reads `kneeDeg`, but the hips and ankles never move.
 */
export function fakeKneeFrame(kneeDeg: number, visibility = 0.99): Landmark[] {
  const hip = { x: 0.5, y: 0.5 }, ankle = { x: 0.5, y: 0.9 };
  const d = kneeDeg >= 179.9 ? 0 : 0.2 / Math.tan(rad(kneeDeg / 2));
  const knee = { x: 0.5 + d, y: 0.7 };
  const shoulder = { x: 0.5, y: 0.25 };
  const frame: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, p: { x: number; y: number }) => (frame[i] = { ...p, visibility });
  for (const [sh, h, k, a] of [
    [LM.leftShoulder, LM.leftHip, LM.leftKnee, LM.leftAnkle],
    [LM.rightShoulder, LM.rightHip, LM.rightKnee, LM.rightAnkle],
  ]) {
    set(sh, shoulder); set(h, hip); set(k, knee); set(a, ankle);
  }
  return frame;
}

/** Front view for jumping jacks: arms raised `raisedDeg` from the sides (0 = arms down, 180 = straight up). */
export function jackFrame(raisedDeg: number, visibility = 0.99): Landmark[] {
  const frame: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, p: { x: number; y: number }) => (frame[i] = { ...p, visibility });
  const A = 0.25;
  for (const [side, s, h, w] of [
    [-1, LM.leftShoulder, LM.leftHip, LM.leftWrist],
    [1, LM.rightShoulder, LM.rightHip, LM.rightWrist],
  ]) {
    const shoulder = { x: 0.5 + side * 0.08, y: 0.35 };
    set(s, shoulder);
    set(h, { x: 0.5 + side * 0.06, y: 0.6 });
    set(w, { x: shoulder.x + side * A * Math.sin(rad(raisedDeg)), y: shoulder.y + A * Math.cos(rad(raisedDeg)) });
  }
  return frame;
}
