"use client";

import { MicIcon } from "./icons";
import { useState } from "react";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { totals, type MealItem, type MealResult } from "@/lib/meal/types";
import { dayKey } from "@/lib/progress/plan";
import { saveMeal } from "@/lib/progress/store";
import { ui, type UiKey } from "@/lib/i18n/ui";

const UNITS = ["piece", "bowl", "glass", "cup", "plate", "tbsp"] as const;

type Step = "idle" | "listening" | "thinking" | "review" | "error";


/** Bottom sheet: say what you ate, check the items, save. */
export function MealLog({ lang, onClose, onSaved }: { lang: string; onClose: () => void; onSaved: () => void }) {
  const mic = useVoiceReply();
  const [step, setStep] = useState<Step>("idle");
  const [result, setResult] = useState<MealResult | null>(null);
  const [items, setItems] = useState<MealItem[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const t = ui(lang);
  /** "2 bowl" → "2 கிண்ணம்"; units we don't know stay as the model wrote them. */
  const unit = (u: string, q: number) => {
    const k = UNITS.find(x => x === u || `${x}s` === u || (x === "glass" && u === "tumbler"));
    if (!k) return `${q} ${u}`;
    const w = t(`unit_${k}` as UiKey);
    return lang === "en-IN" && q > 1 ? `${q} ${w}s` : `${q} ${w}`.trim();
  };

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
        setError(r.transcript ? t("meal_no_food", { t: r.transcript }) : t("meal_not_caught"));
        setStep("error");
      } else setStep("review");
    } catch {
      setError(t("meal_offline"));
      setStep("error");
    }
  }

  async function speak() {
    setError("");
    setStep("listening");
    const clip = await mic.listen({ maxMs: 20_000, endSilenceMs: 1500, startTimeoutMs: 8000 });
    mic.done();
    if (!clip) {
      setError(mic.available ? t("meal_silence") : t("meal_mic_off"));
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

  const sum = totals(items);
  const listening = step === "listening";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("meal_dialog")}
        onClick={e => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-t-[30px] bg-[#0e0e0e] px-6 pb-8 pt-3"
      >
        <span aria-hidden className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />

        {step !== "review" && (
          <>
            <div className="flex flex-col gap-2 text-center">
              <p className="text-3xl font-bold">{t("meal_ask")}</p>
              <p className="text-white/50">{t("meal_example")}</p>
            </div>

            <button
              onClick={listening ? mic.stop : speak}
              disabled={step === "thinking"}
              aria-label={listening ? t("meal_done_talking") : t("meal_talk")}
              className="relative mx-auto flex h-32 w-32 items-center justify-center rounded-full text-black transition-transform disabled:opacity-60"
              style={{
                background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)",
                boxShadow: `0 0 ${30 + mic.level * 60}px rgb(184 244 8 / ${0.35 + mic.level * 0.4})`,
                transform: `scale(${1 + mic.level * 0.12})`,
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <p className="text-center text-lg font-semibold" style={{ color: listening ? "var(--accent)" : undefined }} aria-live="polite">
              {step === "idle" && t("meal_idle")}
              {listening && t("meal_listening")}
              {step === "thinking" && t("meal_thinking")}
              {step === "error" && error}
            </p>

            <form
              onSubmit={e => (e.preventDefault(), sendTyped())}
              className="flex gap-2"
            >
              <label className="sr-only" htmlFor="meal-typed">{t("meal_type")}</label>
              <input
                id="meal-typed"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                placeholder={t("meal_type")}
                className="h-12 flex-1 rounded-2xl bg-white/5 px-4 outline-none placeholder:text-white/35 focus:ring-2 focus:ring-[var(--accent)]"
              />
              <button type="submit" disabled={!typed.trim() || step === "thinking"} className="h-12 rounded-2xl bg-white/10 px-5 font-semibold disabled:opacity-40">
                {t("meal_add")}
              </button>
            </form>
          </>
        )}

        {step === "review" && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold uppercase tracking-wide text-white/45">{t("meal_you_said")}</p>
              <p className="text-xl font-semibold leading-snug">“{result?.transcript}”</p>
            </div>
            <ul className="flex flex-col gap-2">
              {items.map((it, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-lg font-semibold">
                      {it.native}
                      {lang === "en-IN" && it.native !== it.name && <span className="font-normal text-white/50"> · {it.name}</span>}
                    </span>
                    <span className="text-sm text-white/50">
                      {unit(it.unit, it.quantity)} · {t(`meal_${it.meal}`)}
                      {it.daysAgo ? ` · ${t("meal_yesterday")}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="flex flex-col items-end">
                      <span className="font-semibold" style={{ color: "var(--accent-strong)" }}>{t("meal_protein_g", { n: it.protein })}</span>
                      <span className="text-sm text-white/45">{t("kcal_n", { n: it.kcal })}</span>
                    </span>
                    <button
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                      aria-label={t("meal_remove", { name: it.native })}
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
                <span className="text-sm" style={{ color: "var(--accent-strong)" }}>{t("protein")}</span>
                <span className="text-4xl font-bold tabular-nums">{sum.protein} g</span>
              </span>
              <span className="flex flex-col items-end">
                <span className="text-sm text-white/60">{t("calories")}</span>
                <span className="text-2xl font-bold tabular-nums">~{sum.kcal}</span>
              </span>
            </div>
            <p className="text-sm text-white/45">{t("meal_estimate")}</p>
            <div className="flex gap-3">
              <button
                onClick={() => (setStep("idle"), setItems([]), setResult(null))}
                className="flex h-14 items-center gap-2 rounded-2xl bg-white/10 px-5 font-semibold"
              >
                <MicIcon className="text-[var(--accent)]" />
                {t("meal_again")}
              </button>
              <button
                onClick={save}
                disabled={!items.length}
                className="h-14 flex-1 rounded-2xl text-lg font-semibold text-black disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                {t("save")}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
