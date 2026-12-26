// Candidate coach voices (Bulbul v4-flash). IDs checked against the live API roster on Dec 25.
// Gender is inferred from the persona name; the docs don't state it.
import type { LangCode } from "./languages";

export type Voice = { id: string; lang: LangCode; gender: "male" | "female"; style: string };

export const VOICE_CANDIDATES: Voice[] = [
  // Tamil
  { id: "arun_ta_customer", lang: "ta-IN", gender: "male", style: "customer" },
  { id: "ilango_ta_customer", lang: "ta-IN", gender: "male", style: "customer" },
  { id: "aravind_ta_ads", lang: "ta-IN", gender: "male", style: "ads" },
  { id: "vijay_ta_narration", lang: "ta-IN", gender: "male", style: "narration" },
  { id: "gokul_ta_narration", lang: "ta-IN", gender: "male", style: "narration" },
  { id: "senthil_ta_documentary", lang: "ta-IN", gender: "male", style: "documentary" },
  { id: "nila_ta_customer", lang: "ta-IN", gender: "female", style: "customer" },
  { id: "thenmozhi_ta_customer", lang: "ta-IN", gender: "female", style: "customer" },
  // Hindi
  { id: "ratan_hi_sports", lang: "hi-IN", gender: "male", style: "sports" },
  { id: "ratan_hi_latenight_warm", lang: "hi-IN", gender: "male", style: "late night, warm" },
  { id: "shubh_hi_customer", lang: "hi-IN", gender: "male", style: "customer" },
  { id: "tarun_hi_conversational", lang: "hi-IN", gender: "male", style: "conversational" },
  { id: "aditya_hi_conversational", lang: "hi-IN", gender: "male", style: "conversational" },
  { id: "ritu_hi_customer_warm", lang: "hi-IN", gender: "female", style: "customer, warm" },
  // Telugu, Kannada, Malayalam (from the live roster, Dec 26)
  { id: "srinath_te_customer", lang: "te-IN", gender: "male", style: "customer" },
  { id: "charan_te_companion", lang: "te-IN", gender: "male", style: "companion" },
  { id: "darshan_kn_customer", lang: "kn-IN", gender: "male", style: "customer" },
  { id: "chetan_kn_conversation", lang: "kn-IN", gender: "male", style: "conversation" },
  { id: "sreejith_ml_customer", lang: "ml-IN", gender: "male", style: "customer" },
  { id: "midhun_ml_companion", lang: "ml-IN", gender: "male", style: "companion" },
  // English (Indian)
  { id: "ashwin_en_sports_energetic", lang: "en-IN", gender: "male", style: "sports, energetic" },
  { id: "shubh_en_sports", lang: "en-IN", gender: "male", style: "sports" },
  { id: "dev_en_conversational", lang: "en-IN", gender: "male", style: "conversational" },
  { id: "simran_en_conversation", lang: "en-IN", gender: "female", style: "conversation" },
];
