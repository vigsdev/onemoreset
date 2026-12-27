import type { Decision } from "./decide";

/** What the user meant when answering "one more set?" out loud. */
export const INTENTS = {
  more: "Wants to do one more set / continue (yes, let's go, one more, ஆமா, சரி, हाँ, चलो).",
  done: "Wants to stop for today, without pain (no, enough, done, போதும், बस, చాలు, ಸಾಕು, മതി, ব্যস, पुरे, બસ, ਬੱਸ, ବାସ୍).",
  tired: "Says they are tired or out of breath but not hurt (களைப்பா இருக்கு, थक गया).",
  pain: "Mentions pain, injury, dizziness or feeling unwell (வலிக்குது, दर्द, నొప్పి, ನೋವು, വേദന, ব্যথা, दुखतंय, દુખે છે, ਦਰਦ, ଯନ୍ତ୍ରଣା).",
  repeat: "Asks the coach to say it again.",
  unclear: "Nothing clear, background noise, or unrelated speech.",
} as const;

/** Answers to "See you tomorrow. Same time?" */
export const TOMORROW_INTENTS = {
  yes: "Agrees to come back tomorrow (yes, sure, definitely, கண்டிப்பா, வருவேன், हाँ, ज़रूर).",
  no: "Says no, not sure, maybe, or another day (இல்ல, பாக்கலாம், नहीं, देखते हैं).",
  pain: "Mentions pain, injury, dizziness or feeling unwell.",
  repeat: "Asks the coach to say it again.",
  unclear: "Nothing clear, background noise, or unrelated speech.",
} as const;

/** Which question the coach just asked. */
export type Question = "one_more" | "tomorrow";
export const QUESTION_TEXT: Record<Question, string> = {
  one_more: "One more set?",
  tomorrow: "See you tomorrow. Same time?",
};

export type Intent = keyof typeof INTENTS | keyof typeof TOMORROW_INTENTS;

export type ReplyResult = {
  transcript: string;
  intent: Intent;
  intentConfidence: number;
  /** Prism's fresh one-more-set decision, now including what the user said. */
  decision: Decision;
  ms: { stt: number; prism: number };
};
