export const LANGUAGES = {
  "ta-IN": { label: "தமிழ்", english: "Tamil" },
  "hi-IN": { label: "हिन्दी", english: "Hindi" },
  "te-IN": { label: "తెలుగు", english: "Telugu" },
  "kn-IN": { label: "ಕನ್ನಡ", english: "Kannada" },
  "ml-IN": { label: "മലയാളം", english: "Malayalam" },
  "bn-IN": { label: "বাংলা", english: "Bengali" },
  "mr-IN": { label: "मराठी", english: "Marathi" },
  "gu-IN": { label: "ગુજરાતી", english: "Gujarati" },
  "pa-IN": { label: "ਪੰਜਾਬੀ", english: "Punjabi" },
  "od-IN": { label: "ଓଡ଼ିଆ", english: "Odia" },
  "en-IN": { label: "English", english: "English" },
} as const;

export type LangCode = keyof typeof LANGUAGES;
