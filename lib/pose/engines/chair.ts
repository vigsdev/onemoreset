import { SQUAT } from "./squat";
import { AngleRepEngine, type AngleEngineConfig } from "./angle-engine";

/**
 * Chair stands (sit-to-stand): sit on a chair, stand up tall, sit back down. The everyday strength move for
 * older adults. Same knee-angle measure as the squat, but the bottom is a seated knee (about 90–100°)
 * and leaning forward to get up is normal.
 */
export const CHAIR: AngleEngineConfig = {
  ...SQUAT,
  up: 155,
  down: 118,
  attempt: 140,
  minRepMs: 600,
  minBottomMs: 150,
  formLimit: 65,
  formGood: 45,
  idealDepth: 100,
  shallowFlag: "sit_down",
  minDrop: 0.15,
};

export class ChairEngine extends AngleRepEngine {
  constructor() {
    super(CHAIR);
  }
}
