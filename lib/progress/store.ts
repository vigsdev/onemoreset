"use client";

import type { Profile } from "./profile";
import type { CheckIn } from "./checkin";
import { EMPTY, type ChatTurn, type Challenge, type Exercise, type MealRecord, type Memory, type Progress, type WorkoutRecord } from "./plan";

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

/** One check-in per day: a new answer replaces today's. `undefined` removes today's. */
export function saveCheckIn(day: string, c: CheckIn | undefined) {
  const p = loadProgress();
  const rest = (p.checkins ?? []).filter(x => x.day !== day);
  saveProgress({ ...p, checkins: (c ? [...rest, c] : rest).slice(-60) });
}

/** Reps in the 30-second check: on the profile if there is one, else kept until setup makes one. */
export function saveBaseline(exercise: Exercise, reps: number) {
  const p = loadProgress();
  if (p.profile) saveProgress({ ...p, profile: { ...p.profile, baseline: { ...p.profile.baseline, [exercise]: reps } } });
  else saveProgress({ ...p, baseline: { ...p.baseline, [exercise]: reps } });
}

/** The app's language: text on screen and the anna's voice. */
export function saveLang(lang: string) {
  const p = loadProgress();
  saveProgress({ ...p, lang, profile: p.profile ? { ...p.profile, lang } : undefined });
}

/** Keeps a fact from a chat. The same words again only refresh the time. */
export function saveMemory(m: Memory) {
  const p = loadProgress();
  const rest = (p.memories ?? []).filter(x => x.text.trim().toLowerCase() !== m.text.trim().toLowerCase());
  saveProgress({ ...p, memories: [...rest, m].slice(-30) });
}

export function forgetMemory(at: string) {
  const p = loadProgress();
  saveProgress({ ...p, memories: (p.memories ?? []).filter(x => x.at !== at) });
}

/** The chat with anna, newest last; only the recent turns are kept. */
export function saveChat(chat: ChatTurn[]) {
  saveProgress({ ...loadProgress(), chat: chat.slice(-30) });
}

export function clearProgress() {
  localStorage.removeItem(KEY);
}
