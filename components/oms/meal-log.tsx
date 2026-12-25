"use client";

import { useState } from "react";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { totals, type MealItem, type MealResult } from "@/lib/meal/types";
import { dayKey } from "@/lib/progress/plan";
import { saveMeal } from "@/lib/progress/store";

type Step = "idle" | "listening" | "thinking" | "review" | "error";

const PROMPT: Record<string, { ask: string; example: string }> = {
  "ta-IN": { ask: "என்ன சாப்பிட்டீங்க?", example: "“ரெண்டு இட்லி, சாம்பார், ஒரு டம்ளர் பால்”" },
  "hi-IN": { ask: "आपने क्या खाया?", example: "“दो रोटी, दाल और एक कटोरी दही”" },
  "en-IN": { ask: "What did you eat?", example: "“Two idlis, sambar and a glass of milk”" },
};

/** Bottom sheet: say what you ate, check the items, save. */
export function MealLog({ lang, onClose, onSaved }: { lang: string; onClose: () => void; onSaved: () => void }) {
  const mic = useVoiceReply();
  const [step, setStep] = useState<Step>("idle");
  const [result, setResult] = useState<MealResult | null>(null);
  const [items, setItems] = useState<MealItem[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const p = PROMPT[lang] ?? PROMPT["en-IN"];

  async function send(body: FormData) {
    setStep("thinking");
    body.append("lang", lang);
    body.append("hour", String(new Date().getHours()));
    try {
      const res = await fetch("/api/meal", { method: "POST", body });
      const r = (await res.json()) as MealResult & { error?: string };
      if (!res.ok && !r.items) throw new Error(r.error ?? "failed");
      setResult(r);
      setItems(r.items);
      if (!r.items.length) {
        setError(r.transcript ? `Heard “${r.transcript}”, but no food in it. Try again?` : "Didn’t catch that. Try again?");
        setStep("error");
      } else setStep("review");
    } catch {
      setError("Couldn’t reach anna just now. Try again?");
      setStep("error");
    }
  }

  async function speak() {
    setError("");
    setStep("listening");
    const clip = await mic.listen({ maxMs: 20_000, endSilenceMs: 1500, startTimeoutMs: 8000 });
    mic.done();
    if (!clip) {
      setError(mic.available ? "Didn’t hear anything. Tap the mic and talk." : "The mic is off. Type it instead.");
      setStep("error");
      return;
    }
    const f = new FormData();
    f.append("audio", clip, "meal.webm");
    send(f);
  }

  function sendTyped() {
    if (!typed.trim()) return;
    const f = new FormData();
    f.append("text", typed.trim());
    send(f);
  }

  function save() {
    const now = new Date();
    // One record per meal and day ("idli this morning, chapati last night" → two records).
    const groups = new Map<string, MealItem[]>();
    for (const it of items) groups.set(`${it.meal}|${it.daysAgo}`, [...(groups.get(`${it.meal}|${it.daysAgo}`) ?? []), it]);
    for (const [key, group] of groups) {
      const [meal, daysAgo] = key.split("|");
      saveMeal({
        at: now.toISOString(),
        day: dayKey(new Date(now.getTime() - Number(daysAgo) * 86_400_000)),
        meal: meal as MealItem["meal"],
        items: group,
        transcript: result?.transcript ?? "",
        lang,
      });
    }
    onSaved();
  }

  const t = totals(items);
  const listening = step === "listening";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Meal log"
        onClick={e => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-t-[30px] bg-[#12100e] px-6 pb-8 pt-3"
      >
        <span aria-hidden className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />

        {step !== "review" && (
          <>
            <div className="flex flex-col gap-2 text-center">
              <p className="text-3xl font-bold">{p.ask}</p>
              <p className="text-white/50">{p.example}</p>
            </div>

            <button
              onClick={listening ? mic.stop : speak}
              disabled={step === "thinking"}
              aria-label={listening ? "Done talking" : "Talk"}
              className="relative mx-auto flex h-32 w-32 items-center justify-center rounded-full text-black transition-transform disabled:opacity-60"
              style={{
                background: "radial-gradient(circle at 35% 35%, #ffd29e, var(--accent) 55%, #a64f06)",
                boxShadow: `0 0 ${30 + mic.level * 60}px rgb(255 138 31 / ${0.35 + mic.level * 0.4})`,
                transform: `scale(${1 + mic.level * 0.12})`,
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <p className="text-center text-lg font-semibold" style={{ color: listening ? "var(--accent)" : undefined }} aria-live="polite">
              {step === "idle" && "Tap and tell anna"}
              {listening && "Listening… tap when you’re done"}
              {step === "thinking" && "Reading your meal…"}
              {step === "error" && error}
            </p>

            <form
              onSubmit={e => (e.preventDefault(), sendTyped())}
              className="flex gap-2"
            >
              <label className="sr-only" htmlFor="meal-typed">Or type it</label>
              <input
                id="meal-typed"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                placeholder="Or type it"
                className="h-12 flex-1 rounded-2xl bg-white/5 px-4 outline-none placeholder:text-white/35 focus:ring-2 focus:ring-[var(--accent)]"
              />
              <button type="submit" disabled={!typed.trim() || step === "thinking"} className="h-12 rounded-2xl bg-white/10 px-5 font-semibold disabled:opacity-40">
                Add
              </button>
            </form>
          </>
        )}

        {step === "review" && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold uppercase tracking-wide text-white/45">You said</p>
              <p className="text-xl font-semibold leading-snug">“{result?.transcript}”</p>
            </div>
            <ul className="flex flex-col gap-2">
              {items.map((it, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-lg font-semibold">
                      {it.native}
                      {it.native !== it.name && <span className="font-normal text-white/50"> · {it.name}</span>}
                    </span>
                    <span className="text-sm text-white/50">
                      {it.quantity} {it.unit}
                      {it.quantity > 1 && !it.unit.endsWith("s") ? "s" : ""} · {it.meal}
                      {it.daysAgo ? " · yesterday" : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="flex flex-col items-end">
                      <span className="font-semibold" style={{ color: "#ffb066" }}>{it.protein} g protein</span>
                      <span className="text-sm text-white/45">~{it.kcal} kcal</span>
                    </span>
                    <button
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                      aria-label={`Remove ${it.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-white/10"
                    >
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between rounded-2xl px-5 py-4" style={{ background: "var(--accent-subtle)" }}>
              <span className="flex flex-col">
                <span className="text-sm" style={{ color: "#ffb066" }}>Protein</span>
                <span className="text-4xl font-bold tabular-nums">{t.protein} g</span>
              </span>
              <span className="flex flex-col items-end">
                <span className="text-sm text-white/60">Calories</span>
                <span className="text-2xl font-bold tabular-nums">~{t.kcal}</span>
              </span>
            </div>
            <p className="text-sm text-white/45">Estimates from typical portions. Remove anything that’s wrong.</p>
            <div className="flex gap-3">
              <button
                onClick={() => (setStep("idle"), setItems([]), setResult(null))}
                className="h-14 rounded-2xl bg-white/10 px-5 font-semibold"
              >
                Say it again
              </button>
              <button
                onClick={save}
                disabled={!items.length}
                className="h-14 flex-1 rounded-2xl text-lg font-semibold text-black disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                Save
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
