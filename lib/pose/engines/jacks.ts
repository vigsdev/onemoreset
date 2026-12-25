import { angle, visible } from "../angles";
import { LM, type Landmark } from "../landmarks";
import { AngleRepEngine, bothSides, type AngleEngineConfig } from "./angle-engine";

const ARMS = [
  [LM.leftHip, LM.leftShoulder, LM.leftWrist],
  [LM.rightHip, LM.rightShoulder, LM.rightWrist],
];

/**
 * Jumping jacks, facing the camera. Counted from the arms (down at the sides → overhead → down), so a
 * stepping jack without the jump counts too. The engine counts top → bottom → top on one angle, so it reads
 * 180° minus how far the arms are raised: arms down ≈ 165°, arms overhead ≈ 15°.
 */
export const JACKS: AngleEngineConfig = {
  up: 135,
  down: 55,
  attempt: 105,
  band: 8,
  minRepMs: 300,
  minBottomMs: 30,
  hiddenMs: 600,
  formLimit: 999,
  formFlag: "arms_up",
  idealDepth: 30,
  formGood: 0,
  shallowFlag: "arms_up",
  measure(l: Landmark[]) {
    const raised = bothSides(l, ARMS, p => visible(p), ([h, s, w]) => angle(l[h], l[s], l[w]));
    if (raised === null) return null;
    return { angle: 180 - raised, form: 0 };
  },
};

export class JacksEngine extends AngleRepEngine {
  constructor() {
    super(JACKS);
  }
}
