import { angle, visible } from "../angles";
import { LM, type Landmark } from "../landmarks";
import { AngleRepEngine, bothSides, type AngleEngineConfig } from "./angle-engine";

const ARMS = [
  [LM.leftShoulder, LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow, LM.rightWrist],
];
const TORSO = [
  [LM.leftShoulder, LM.leftHip],
  [LM.rightShoulder, LM.rightHip],
];
/** Torso steeper than this from horizontal = not in a push-up position (standing, walking, kneeling up). */
const MAX_TORSO_TILT = 45;

const BODY = [
  [LM.leftShoulder, LM.leftHip, LM.leftAnkle],
  [LM.rightShoulder, LM.rightHip, LM.rightAnkle],
];

export const PUSHUP: AngleEngineConfig = {
  up: 155,
  down: 90,
  attempt: 130,
  band: 8,
  minRepMs: 400,
  minBottomMs: 80,
  hiddenMs: 600,
  /** How far the shoulder–hip–ankle line bends from straight (degrees): hips sagging or piking. */
  formLimit: 25,
  formFlag: "back_straight",
  /** Chest close to the floor. */
  idealDepth: 80,
  /** Body nearly a straight line. */
  formGood: 10,
  shallowFlag: "go_lower",
  measure(l: Landmark[]) {
    const elbow = bothSides(l, ARMS, p => visible(p), ([s, e, w]) => angle(l[s], l[e], l[w]));
    if (elbow === null) return null;
    const line = bothSides(l, BODY, p => visible(p), ([s, h, a]) => 180 - angle(l[s], l[h], l[a])) ?? 0;
    return { angle: elbow, form: line };
  },
  ready(l: Landmark[]) {
    // Raw normalized coords: in landscape this overstates the tilt a little, which only makes the check stricter.
    const tilt = bothSides(l, TORSO, p => visible(p), ([s, h]) =>
      (Math.atan2(Math.abs(l[s].y - l[h].y), Math.abs(l[s].x - l[h].x)) * 180) / Math.PI,
    );
    return tilt !== null && tilt <= MAX_TORSO_TILT;
  },
  readyMs: 400,
};

export class PushupEngine extends AngleRepEngine {
  constructor() {
    super(PUSHUP);
  }
}
