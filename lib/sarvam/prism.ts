import { sarvamJson } from "./client";

// Sarvam Prism: Decisions API. Yes/no, choice and score answers with probabilities.
export const PRISM_MODEL = "sarvam-prism";

export type PrismQuestion =
  | { type: "noul"; instructions: string; criteria?: { true: string; false: string } }
  | { type: "choice"; instructions?: string; criteria: Record<string, string> }
  | { type: "score"; instructions?: string; criteria: string[] };

export type PrismAnswer =
  | { type: "noul"; noul: number }
  | { type: "choice"; choice: string; confidence: number; probabilities: Record<string, number> }
  | {
      type: "score";
      score: number;
      confidence: number;
      legend: Record<string, string>;
      probabilities: Record<string, number>;
    };

type PrismResponse = {
  model: string;
  answers: Record<string, PrismAnswer>;
  usage: { input_tokens: number; output_tokens: number };
};

export async function decide<Q extends Record<string, PrismQuestion>>(
  state: string | object,
  questions: Q,
): Promise<{ [K in keyof Q]: PrismAnswer }> {
  const res = await sarvamJson<PrismResponse>("/v2/systemone", {
    model: PRISM_MODEL,
    state,
    questions,
  });
  return res.answers as { [K in keyof Q]: PrismAnswer };
}
