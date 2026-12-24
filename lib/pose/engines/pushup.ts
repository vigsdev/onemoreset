import { angle, visible } from "../angles";
import { LM, type Landmark } from "../landmarks";
import { AngleRepEngine, bothSides, type AngleEngineConfig } from "./angle-engine";

const ARMS = [
  [LM.leftShoulder, LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow, LM.rightWrist],
];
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
  shallowFlag: "go_lower",
  measure(l: Landmark[]) {
    const elbow = bothSides(l, ARMS, p => visible(p), ([s, e, w]) => angle(l[s], l[e], l[w]));
    if (elbow === null) return null;
    const line = bothSides(l, BODY, p => visible(p), ([s, h, a]) => 180 - angle(l[s], l[h], l[a])) ?? 0;
    return { angle: elbow, form: line };
  },
};

export class PushupEngine extends AngleRepEngine {
  constructor() {
    super(PUSHUP);
  }
}
