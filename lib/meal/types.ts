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

/** Words that name a meal or time of day, in English, Tamil, Hindi and their romanised forms. */
const MEAL_WORDS =
  /breakfast|lunch|dinner|supper|tiffin|snack|morning|evening|night|காலை|மதிய|சாயங்கால|ராத்திரி|இரவு|நைட்|டிபன்|ப்ரேக்ஃபாஸ்ட்|லஞ்ச்|டின்னர்|नाश्ता|नाश्ते|सुबह|दोपहर|शाम|रात|डिनर|लंच|kaalai|kalai|madhiyam|raathiri|rathiri|iravu|nashta|subah|dopahar|shaam|raat/i;

export const mentionsMeal = (transcript: string) => MEAL_WORDS.test(transcript);
