export const LANGUAGES = {
  "ta-IN": { label: "தமிழ்", english: "Tamil" },
  "hi-IN": { label: "हिन्दी", english: "Hindi" },
  "en-IN": { label: "English", english: "English" },
} as const;

export type LangCode = keyof typeof LANGUAGES;
