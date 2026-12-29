import { describe, expect, it } from "vitest";
import { mealForHour, mentionsMeal, saidMeals, totals } from "@/lib/meal/types";
import { summary, type MealRecord } from "@/lib/progress/plan";

describe("meals", () => {
  it("picks a meal from the clock", () => {
    expect([7, 12, 17, 21].map(mealForHour)).toEqual(["breakfast", "lunch", "snack", "dinner"]);
  });

  it("notices when the user names a meal, in any of the three languages", () => {
    for (const t of ["lunch curd rice", "நேத்து ராத்திரி சப்பாத்தி", "रात को दाल चावल", "kaalai idli", "breakfast two eggs"])
      expect(mentionsMeal(t), t).toBe(true);
    for (const t of ["ரெண்டு இட்லி, சாம்பார்", "दो रोटी, दाल", "rendu dosa, oru coffee"]) expect(mentionsMeal(t), t).toBe(false);
  });

  it("knows which meal a time of day means", () => {
    expect(saidMeals("afternoon ku naan sadham sapten")).toEqual(["lunch"]);
    expect(saidMeals("ஆஃப்டர்நூன் சாதம் சாப்டேன்")).toEqual(["lunch"]);
    expect(saidMeals("மத்தியானம் சாதம் சாப்டேன்")).toEqual(["lunch"]);
    expect(saidMeals("दोपहर में दाल चावल")).toEqual(["lunch"]);
    expect(saidMeals("evening sundal")).toEqual(["snack"]);
    expect(saidMeals("idli for breakfast, rice for lunch")).toEqual(["breakfast", "lunch"]);
    expect(saidMeals("rendu chapati")).toEqual([]);
  });

  it("adds up protein and calories", () => {
    expect(totals([{ kcal: 116, protein: 4 }, { kcal: 130.4, protein: 6.4 }])).toEqual({ kcal: 246, protein: 10 });
  });

  it("counts today's protein in the summary, not yesterday's", () => {
    const meal = (day: string, protein: number): MealRecord => ({
      at: `${day}T08:00:00.000Z`, day, meal: "breakfast", transcript: "", lang: "ta-IN",
      items: [{ name: "idli", native: "இட்லி", quantity: 2, unit: "piece", kcal: 116, protein, meal: "breakfast", daysAgo: 0 }],
    });
    const s = summary({ workouts: [], meals: [meal("2026-12-25", 4), meal("2026-12-26", 6), meal("2026-12-26", 8)] }, new Date(2026, 11, 26, 12), "squat");
    expect(s.proteinToday).toBe(14);
    expect(s.mealsToday).toEqual(["breakfast"]);
  });
});
