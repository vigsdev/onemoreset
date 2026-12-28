import { describe, expect, it } from "vitest";
import { talkFacts } from "@/lib/coach/talk";
import { EMPTY, type Progress } from "@/lib/progress/plan";

const now = new Date("2026-12-27T18:00:00");

describe("talkFacts", () => {
  it("says there is no workout yet for a new user", () => {
    const f = talkFacts(EMPTY, now);
    expect(f).toContain("They have not done a workout yet.");
    expect(f.at(-1)).toBe("Time now (for meal or sleep timing only): evening.");
  });

  it("passes on what the user told anna, and recent workouts with when they happened", () => {
    const p: Progress = {
      ...EMPTY,
      workouts: [
        { at: "2026-12-26T09:00:00", exercise: "squat", lang: "en-IN", sets: [{ reps: 12, formScore: 88 }], totalReps: 12, formScore: 88, bonusSets: 0 },
      ],
      memories: [{ at: "2026-12-26T10:00:00", text: "Doesn’t eat eggs", lang: "en-IN" }],
    };
    const f = talkFacts(p, now).join("\n");
    expect(f).toContain("12 squats yesterday (form 88/100)");
    expect(f).toContain("They told you before: Doesn’t eat eggs");
  });
});

describe("cleanAction", () => {
  it("keeps only actions the app can do, with valid values", async () => {
    const { cleanAction } = await import("@/lib/coach/talk");
    expect(cleanAction({ type: "feel", feeling: "busy" })).toEqual({ type: "feel", feeling: "busy" });
    expect(cleanAction({ type: "feel", feeling: "hungry" })).toBeNull();
    expect(cleanAction({ type: "set_minutes", minutes: "20" })).toEqual({ type: "set_minutes", minutes: 20 });
    expect(cleanAction({ type: "set_minutes", minutes: 12 })).toBeNull();
    expect(cleanAction({ type: "start_workout", exercise: "burpee" })).toEqual({ type: "start_workout", exercise: null });
    expect(cleanAction({ type: "log_meal", food: "  " })).toBeNull();
    expect(cleanAction({ type: "delete_everything" })).toBeNull();
    expect(cleanAction(null)).toBeNull();
  });
});

describe("askedLanguage", () => {
  it("spots a plain ask to switch language, and nothing else", async () => {
    const { askedLanguage } = await import("@/lib/coach/talk");
    expect(askedLanguage("Speak in Tamil please.")).toBe("ta-IN");
    expect(askedLanguage("Hindi mein baat karo")).toBe("hi-IN");
    expect(askedLanguage("தமிழ்ல பேசுங்க")).toBe("ta-IN");
    expect(askedLanguage("is tamil food healthy for weight loss?")).toBeNull();
    expect(askedLanguage("I had idli for breakfast")).toBeNull();
  });
});

describe("saidName", () => {
  it("picks a plainly said name", async () => {
    const { saidName } = await import("@/lib/coach/talk");
    expect(saidName("En peru Vignesh.")).toBe("Vignesh");
    expect(saidName("my name is meena")).toBe("Meena");
    expect(saidName("मेरा नाम राहुल है")).toBe("राहुल");
    expect(saidName("I had idli")).toBeNull();
  });
});
