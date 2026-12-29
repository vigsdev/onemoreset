// Shared between /api/meal and the client.

export const MEALS = ["breakfast", "lunch", "snack", "dinner"] as const;
export type MealName = (typeof MEALS)[number];

export type MealItem = {
  /** Common Indian-English name, e.g. "idli", "curd rice". */
  name: string;
  /** The same food in the user's script, e.g. "இட்லி" (equals `name` for English). */
  native: string;
  quantity: number;
  /** "piece", "bowl", "glass", "cup", "plate", "serving"… */
  unit: string;
  kcal: number;
  protein: number;
  meal: MealName;
  /** 0 = today, 1 = yesterday. */
  daysAgo: 0 | 1;
};

export type MealResult = {
  transcript: string;
  items: MealItem[];
  /** One short line from the model when something was unclear, else "". */
  note: string;
  ms: { stt: number; parse: number; transliterate: number };
};

export const totals = (items: Pick<MealItem, "kcal" | "protein">[]) => ({
  kcal: Math.round(items.reduce((s, i) => s + i.kcal, 0)),
  protein: Math.round(items.reduce((s, i) => s + i.protein, 0)),
});

/** Default meal from the clock, when the user doesn't say which. */
export function mealForHour(h: number): MealName {
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}

/** Words that name a meal or a time of day, in English, Tamil, Hindi and their romanised forms, by the meal they mean. */
const MEAL_WORDS: Record<MealName, RegExp> = {
  breakfast: /breakfast|morning|tiffin|காலை|டிபன்|ப்ரேக்ஃபாஸ்ட்|மார்னிங்|नाश्ता|नाश्ते|सुबह|kaalai|kalai|nashta|subah/i,
  lunch: /lunch|afternoon|noon|மதிய|மத்தியான|மத்தியம்|லஞ்ச்|ஆஃப்டர்நூன்|நூன்|दोपहर|लंच|madhiyam|mathiyam|madhyanam|mathiyanam|dopahar/i,
  snack: /snack|evening|சாயங்கால|சாயந்திர|ஈவினிங்|ஸ்நாக்ஸ்|शाम|स्नैक|saayangalam|sayangalam|shaam/i,
  dinner: /dinner|supper|night|ராத்திரி|இரவு|நைட்|டின்னர்|रात|डिनर|raathiri|rathiri|iravu|raat/i,
};

/** The meals the user named, in order of the list ("for lunch" → ["lunch"]). Empty when they named none. */
export const saidMeals = (transcript: string) => MEALS.filter(m => MEAL_WORDS[m].test(transcript));

export const mentionsMeal = (transcript: string) => saidMeals(transcript).length > 0;
