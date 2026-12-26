export const LANGUAGES = {
  "ta-IN": { label: "தமிழ்", english: "Tamil" },
  "hi-IN": { label: "हिन्दी", english: "Hindi" },
  "te-IN": { label: "తెలుగు", english: "Telugu" },
  "kn-IN": { label: "ಕನ್ನಡ", english: "Kannada" },
  "ml-IN": { label: "മലയാളം", english: "Malayalam" },
  "en-IN": { label: "English", english: "English" },
} as const;

export type LangCode = keyof typeof LANGUAGES;
