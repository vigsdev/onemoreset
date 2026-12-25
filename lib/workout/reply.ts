import type { Decision } from "./decide";

/** What the user meant when answering "one more set?" out loud. */
export const INTENTS = {
  more: "Wants to do one more set / continue (yes, let's go, one more, ஆமா, சரி, हाँ, चलो).",
  done: "Wants to stop for today, without pain (no, enough, done, போதும், बस).",
  tired: "Says they are tired or out of breath but not hurt (களைப்பா இருக்கு, थक गया).",
  pain: "Mentions pain, injury, dizziness or feeling unwell (வலிக்குது, दर्द).",
  repeat: "Asks the coach to say it again.",
  unclear: "Nothing clear, background noise, or unrelated speech.",
} as const;

export type Intent = keyof typeof INTENTS;

export type ReplyResult = {
  transcript: string;
  intent: Intent;
  intentConfidence: number;
  /** Prism's fresh one-more-set decision, now including what the user said. */
  decision: Decision;
  ms: { stt: number; prism: number };
};
