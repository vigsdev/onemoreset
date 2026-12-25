import { angle, leanFromVertical, visible } from "../angles";
import { LM, type Landmark } from "../landmarks";
import { AngleRepEngine, bothSides, type AngleEngineConfig } from "./angle-engine";

const SIDES = [
  [LM.leftHip, LM.leftKnee, LM.leftAnkle, LM.leftShoulder],
  [LM.rightHip, LM.rightKnee, LM.rightAnkle, LM.rightShoulder],
];

export const SQUAT: AngleEngineConfig = {
  up: 160,
  down: 105,
  attempt: 140,
  band: 8,
  minRepMs: 400,
  minBottomMs: 100,
  hiddenMs: 600,
  /** Torso lean from vertical (degrees) at its worst during the rep. */
  formLimit: 55,
  formFlag: "chest_up",
  /** Thighs about parallel. */
  idealDepth: 90,
  /** Some forward lean is natural in a squat. */
  formGood: 30,
  shallowFlag: "go_lower",
  measure(l: Landmark[]) {
    const legs = SIDES.map(s => s.slice(0, 3));
    const knee = bothSides(l, legs, p => visible(p), ([h, k, a]) => angle(l[h], l[k], l[a]));
    if (knee === null) return null;
    const lean = bothSides(l, SIDES, p => visible(p), ([h, , , s]) => leanFromVertical(l[s], l[h])) ?? 0;
    return { angle: knee, form: lean };
  },
};

export class SquatEngine extends AngleRepEngine {
  constructor() {
    super(SQUAT);
  }
}
