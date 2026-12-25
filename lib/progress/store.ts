"use client";

import type { Profile } from "./profile";
import { EMPTY, type Challenge, type MealRecord, type Progress, type WorkoutRecord } from "./plan";

const KEY = "oms:progress";
const OLD_PROMISE_KEY = "oms:next-session";

export function loadProgress(): Progress {
  if (typeof window === "undefined") return EMPTY;
  try {
    const p = { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Progress>) };
    // Promise saved by the first version of the "see you tomorrow" reply.
    const old = localStorage.getItem(OLD_PROMISE_KEY);
    if (old && !p.promise) {
      p.promise = JSON.parse(old);
      localStorage.removeItem(OLD_PROMISE_KEY);
      saveProgress(p);
    }
    return p;
  } catch {
    return EMPTY;
  }
}

export function saveProgress(p: Progress) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

/** Adds a workout, or replaces the one with the same start time (a bonus set updates the same workout). */
export function saveWorkout(w: WorkoutRecord) {
  const p = loadProgress();
  saveProgress({ ...p, workouts: [...p.workouts.filter(x => x.at !== w.at), w].slice(-200) });
}

export function setChallenge(c: Challenge | undefined) {
  saveProgress({ ...loadProgress(), challenge: c });
}

export function setPromise(promise: Progress["promise"]) {
  saveProgress({ ...loadProgress(), promise });
}

export function saveMeal(m: MealRecord) {
  const p = loadProgress();
  saveProgress({ ...p, meals: [...(p.meals ?? []), m].slice(-300) });
}

export function saveProfile(profile: Profile) {
  saveProgress({ ...loadProgress(), profile });
}
