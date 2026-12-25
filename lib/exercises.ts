// Every exercise OMS can count, in one place. Engines live in lib/pose/engines.

export const EXERCISE_IDS = ["squat", "pushup", "chair", "jack"] as const;
export type Exercise = (typeof EXERCISE_IDS)[number];

export const EX: Record<
  Exercise,
  {
    /** English name, for the models' facts. */
    en: string;
    /** UI text keys: lowercase plural ("squats") and title ("Squats"). */
    plural: "squats" | "pushups" | "chairs" | "jacks";
    label: "ex_squat" | "ex_pushup" | "ex_chair" | "ex_jack";
    /** Setup tip shown before the set. */
    tip: "tip_squat" | "tip_pushup" | "tip_chair" | "tip_jack";
    /** Goal choices on home, and the highest daily goal a plan may suggest. */
    goals: number[];
    cap: number;
  }
> = {
  squat: { en: "squats", plural: "squats", label: "ex_squat", tip: "tip_squat", goals: [50, 100, 150], cap: 150 },
  pushup: { en: "push-ups", plural: "pushups", label: "ex_pushup", tip: "tip_pushup", goals: [20, 30, 50], cap: 60 },
  chair: { en: "chair stands", plural: "chairs", label: "ex_chair", tip: "tip_chair", goals: [20, 30, 50], cap: 80 },
  jack: { en: "jumping jacks", plural: "jacks", label: "ex_jack", tip: "tip_jack", goals: [50, 100, 150], cap: 200 },
};

export const isExercise = (x: unknown): x is Exercise => (EXERCISE_IDS as readonly unknown[]).includes(x);
