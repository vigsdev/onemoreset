"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { InViewTitle } from "@/components/arc/in-view-title/in-view-title";
import { PAGE } from "./nav";
import { AppShell, useShell } from "./app-shell";
import { PlanDays } from "./home";
import { MealLog } from "./meal-log";
import { ReminderCard } from "./reminder";
import { CameraIcon, EditIcon, MicIcon, TrashIcon, WaveIcon } from "./icons";
import { dayKey, summary, type Progress } from "@/lib/progress/plan";
import { clearProgress, forgetMemory, setChallenge } from "@/lib/progress/store";
import { suggestPlan } from "@/lib/progress/profile";
import { MEALS } from "@/lib/meal/types";
import { EX, EXERCISE_IDS, type Exercise } from "@/lib/exercises";
import { LANGUAGES } from "@/lib/sarvam/languages";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;
const DAY = 86_400_000;
const days = (now: Date, n: number) => Array.from({ length: n }, (_, i) => dayKey(new Date(now.getTime() - (n - 1 - i) * DAY)));
const exName = (t: T, e: Exercise) => t(EX[e].plural);

function Page({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <main className={`${PAGE} flex flex-col gap-6`}>
      <header className="flex flex-col gap-1">
        <InViewTitle as="h1" className="text-4xl font-bold tracking-tight sm:text-5xl" text={title} />
        {sub && <p className="t-body text-lg">{sub}</p>}
      </header>
      {children}
    </main>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flex flex-col gap-4 rounded-3xl bg-white/5 p-6 sm:p-7 ${className}`}>{children}</section>;
}

// ── Progress ────────────────────────────────────────────────────────────────

export function ProgressPage() {
  return (
    <AppShell>
      <ProgressScreen />
    </AppShell>
  );
}

function ProgressScreen() {
  const { progress, t, now, lang, refresh } = useShell();
  const w = progress.workouts;
  const c = progress.challenge;
  const s = summary(progress, now, c?.exercise ?? "squat");
  const repsOn = new Map<string, number>();
  for (const x of w) repsOn.set(dayKey(x.at), (repsOn.get(dayKey(x.at)) ?? 0) + x.totalReps);

  if (!w.length)
    return (
      <Page title={t("tab_progress")}>
        <Card className="items-start">
          <p className="t-title text-xl">{t("progress_empty")}</p>
          <Link href={`/workout?test=1&ex=squat&lang=${lang}&go=1&first=1`} className="rounded-full px-7 py-3.5 text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
            {t("try_first")}
          </Link>
        </Card>
      </Page>
    );

  return (
    <Page title={t("tab_progress")} sub={t("progress_sub", { n: w.length })}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <p className="t-title text-lg">{t("grid_title")}</p>
            {s.streak > 0 && <span className="text-sm font-semibold text-[var(--accent)]">{t("streak", { n: s.streak })}</span>}
          </div>
          <StreakGrid t={t} now={now} repsOn={repsOn} />
        </Card>
        <Card>
          <p className="t-title text-lg">{t("form_title")}</p>
          <FormBars t={t} progress={progress} />
          <p className="t-small">{t("form_note")}</p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {EXERCISE_IDS.filter(e => w.some(x => x.exercise === e)).map(e => (
          <ExerciseCard key={e} t={t} e={e} progress={progress} now={now} />
        ))}
      </div>

      {c && s.challenge && (
        <PlanDays t={t} c={c} s={s} now={now} progress={progress} onReset={() => (setChallenge(undefined), refresh())} />
      )}

      <Card>
        <p className="t-title text-lg">{t("recent")}</p>
        <ul className="flex flex-col divide-y divide-white/[.06]">
          {[...w].reverse().slice(0, 8).map(x => (
            <li key={x.at} className="flex items-center justify-between gap-4 py-3">
              <span className="text-white/60">{new Date(x.at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
              <span className="text-right font-semibold">
                {t("workout_row", { reps: x.totalReps, ex: exName(t, x.exercise), sets: x.sets.length === 1 ? t("sets_one") : t("sets_n", { n: x.sets.length }), f: x.formScore })}
                {x.bonusSets > 0 && " 🔥"}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}

/** 12 weeks of days, a column per week, brighter on days with more reps. */
function StreakGrid({ t, now, repsOn }: { t: T; now: Date; repsOn: Map<string, number> }) {
  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7 * 11);
  const today = dayKey(now);
  const max = Math.max(1, ...repsOn.values());
  const shade = (n: number) => (n <= 0 ? "rgb(255 255 255 / .07)" : `rgb(184 244 8 / ${(0.3 + 0.7 * Math.min(1, n / max)).toFixed(2)})`);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-flow-col grid-rows-7 gap-1.5">
        {Array.from({ length: 12 * 7 }, (_, i) => {
          const d = dayKey(new Date(monday.getTime() + i * DAY));
          const future = d > today;
          const n = repsOn.get(d) ?? 0;
          return (
            <span
              key={d}
              title={n ? `${d}: ${n}` : d}
              className="aspect-square rounded-[5px]"
              style={{ background: future ? "transparent" : shade(n), outline: d === today ? "2px solid var(--accent)" : undefined, outlineOffset: 1 }}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-1.5 text-xs text-white/45">
        {t("grid_less")}
        {[0, 0.25, 0.6, 1].map(f => (
          <span key={f} className="h-3 w-3 rounded-[3px]" style={{ background: shade(f * max) }} />
        ))}
        {t("grid_more")}
      </div>
    </div>
  );
}

function FormBars({ t, progress }: { t: T; progress: Progress }) {
  const last = progress.workouts.slice(-10);
  return (
    <div className="flex h-44 items-end gap-2">
      {last.map(x => (
        <div key={x.at} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-xs font-bold tabular-nums">{x.formScore}</span>
          <span className="w-full rounded-lg" style={{ height: `${Math.max(6, x.formScore)}%`, background: x.formScore >= 80 ? "var(--accent)" : "rgb(184 244 8 / .4)" }} />
          <span className="text-[11px] text-white/40" title={exName(t, x.exercise)}>{new Date(x.at).toLocaleDateString("en-IN", { weekday: "narrow" })}</span>
        </div>
      ))}
    </div>
  );
}

function ExerciseCard({ t, e, progress, now }: { t: T; e: Exercise; progress: Progress; now: Date }) {
  const byDay = new Map<string, number>();
  for (const x of progress.workouts) if (x.exercise === e) byDay.set(dayKey(x.at), (byDay.get(dayKey(x.at)) ?? 0) + x.totalReps);
  const last14 = days(now, 14).map(d => byDay.get(d) ?? 0);
  const week = last14.slice(7).reduce((a, b) => a + b, 0);
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  const best = Math.max(0, ...byDay.values());
  const max = Math.max(1, ...last14);
  const pts = last14.map((n, i) => `${(i / 13) * 100},${36 - (n / max) * 32}`).join(" ");
  return (
    <Card className="gap-3">
      <p className="t-label">{t(EX[e].label)}</p>
      <p className="flex items-baseline gap-2">
        <span className="text-5xl font-bold tabular-nums" style={{ color: "var(--accent)" }}>{week}</span>
        <span className="t-small">{t("week_reps")}</span>
      </p>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
        <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <p className="t-small flex justify-between gap-2">
        <span>{t("total_reps", { n: total })}</span>
        <span>{t("best_day", { n: best })}</span>
      </p>
    </Card>
  );
}

// ── Food ────────────────────────────────────────────────────────────────────

export function FoodPage() {
  return (
    <AppShell>
      <FoodScreen />
    </AppShell>
  );
}

function FoodScreen() {
  const { progress, t, now, lang, refresh } = useShell();
  const [log, setLog] = useState<null | "talk" | "photo">(null);
  const today = dayKey(now);
  const meals = (progress.meals ?? []).filter(m => m.day === today);
  const items = meals.flatMap(m => m.items);
  const protein = Math.round(items.reduce((n, i) => n + i.protein, 0));
  const kcal = Math.round(items.reduce((n, i) => n + i.kcal, 0));
  const goal = progress.profile ? suggestPlan(progress.profile).proteinG : null;
  const week = days(now, 7).map(d => ({
    d,
    g: Math.round((progress.meals ?? []).filter(m => m.day === d).flatMap(m => m.items).reduce((n, i) => n + i.protein, 0)),
  }));
  const weekMax = Math.max(goal ?? 1, ...week.map(x => x.g));
  const byMeal = MEALS.map(meal => {
    const its = meals.filter(m => m.meal === meal).flatMap(m => m.items);
    return { meal, items: its, g: Math.round(its.reduce((n, i) => n + i.protein, 0)) };
  });
  const mealMax = Math.max(1, ...byMeal.map(x => x.g));

  return (
    <Page title={t("tab_food")}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="justify-between">
          <div>
            <p className="t-label">{t("protein_today")}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-[88px] font-bold leading-none tabular-nums" style={{ color: "var(--accent)" }}>{protein}</span>
              <span className="text-3xl font-bold text-white/70">{goal ? `/ ${goal} g` : "g"}</span>
            </p>
            {goal && (
              <>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (protein / goal) * 100)}%`, background: "var(--accent)" }} />
                </div>
                <p className="t-small mt-2">{protein >= goal ? t("protein_hit") : t("protein_left", { n: goal - protein })} · {t("kcal_today", { n: kcal })}</p>
              </>
            )}
            {!goal && <p className="t-small mt-2">{t("kcal_today", { n: kcal })}</p>}
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button onClick={() => setLog("talk")} className="flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-4 text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
              <MicIcon /> {t("tell_meal")}
            </button>
            <button onClick={() => setLog("photo")} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white/10 px-6 py-4 text-lg font-semibold hover:bg-white/15">
              <CameraIcon className="text-[var(--accent)]" /> {t("food_photo")}
            </button>
          </div>
        </Card>

        <Card>
          <p className="t-title text-lg">{t("food_today")}</p>
          {meals.length === 0 ? (
            <p className="t-body py-6">{t("food_empty")}</p>
          ) : (
            <div className="grid grid-cols-4 gap-3">
              {byMeal.map(({ meal, items: its, g }) => (
                <div key={meal} className="flex flex-col gap-2">
                  <div className="flex h-36 items-end">
                    <span
                      className="grid w-full place-items-center rounded-2xl text-sm font-bold"
                      style={{ height: its.length ? `${Math.max(28, (g / mealMax) * 100)}%` : "28px", background: its.length ? "var(--accent)" : "rgb(255 255 255 / .06)", color: its.length ? "#000" : "rgb(255 255 255 / .4)" }}
                    >
                      {its.length ? `${g} g` : "·"}
                    </span>
                  </div>
                  <span className="text-sm font-semibold">{t(`meal_${meal}`)}</span>
                  <span className="line-clamp-3 text-xs text-white/50">
                    {its.length ? its.map(i => (i.quantity > 1 ? `${i.quantity} ${i.native}` : i.native)).join(", ") : t("food_not_yet")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <p className="t-title text-lg">{t("food_week")}</p>
        <div className="flex flex-col gap-1.5">
          <div className="relative flex h-32 items-end gap-3">
            {goal && <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-white/30" style={{ bottom: `${(goal / weekMax) * 100}%` }} />}
            {week.map(({ d, g }) => (
              <div key={d} className="relative flex h-full flex-1 items-end">
                <span className="w-full rounded-lg" style={{ height: `${Math.max(5, (g / weekMax) * 100)}%`, background: d === today ? "var(--accent)" : g ? "rgb(184 244 8 / .45)" : "rgb(255 255 255 / .07)" }} />
                {g > 0 && <span className="absolute inset-x-0 text-center text-xs font-bold tabular-nums" style={{ bottom: `calc(${(g / weekMax) * 100}% + 4px)` }}>{g}</span>}
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            {week.map(({ d }) => (
              <span key={d} className="flex-1 text-center text-[11px] text-white/45">{new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" })}</span>
            ))}
          </div>
        </div>
      </Card>

      {log && <MealLog lang={lang} autoListen={log === "talk"} onClose={() => setLog(null)} onSaved={() => (setLog(null), refresh())} />}
    </Page>
  );
}

// ── Me ──────────────────────────────────────────────────────────────────────

export function MePage() {
  return (
    <AppShell>
      <MeScreen />
    </AppShell>
  );
}

function MeScreen() {
  const { progress, t, lang, refresh, openTalk } = useShell();
  const router = useRouter();
  const p = progress.profile;
  const memories = [...(progress.memories ?? [])].reverse();

  return (
    <Page title={t("tab_me")}>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          {p ? (
            <>
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 place-items-center rounded-full text-2xl font-bold text-black" style={{ background: "var(--accent)" }}>
                  {(p.name || "?").trim().charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="text-2xl font-bold">{p.name || t("about_you")}</p>
                  <p className="t-small">{LANGUAGES[lang]?.label}</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <Fact k={t("me_age")} v={t(`age_${p.age}`)} />
                <Fact k={t("me_why")} v={t(`why_${p.why}`)} />
                {p.minutes && <Fact k={t("me_time")} v={t("min_n", { n: p.minutes })} />}
                {p.weightKg && <Fact k={t("weight_label")} v={`${p.weightKg} kg`} />}
              </dl>
              <div className="flex flex-wrap gap-2.5">
                <Link href="/setup?step=plan" className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 font-semibold hover:bg-white/15">
                  <EditIcon width={18} height={18} className="text-[var(--accent)]" /> {t("edit_plan")}
                </Link>
                <Link href="/setup" className="rounded-full px-5 py-3 font-semibold text-white/60 hover:text-white">
                  {t("redo_setup")}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="t-title text-xl">{t("me_no_profile")}</p>
              <Link href="/setup" className="self-start rounded-full px-7 py-3.5 text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
                {t("make_plan")}
              </Link>
            </>
          )}
        </Card>

        <Card>
          <div>
            <p className="t-title text-lg">{t("remembers_title")}</p>
            <p className="t-small mt-1">{t("remembers_sub")}</p>
          </div>
          {memories.length === 0 ? (
            <p className="t-body">{t("remembers_empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {memories.map(m => (
                <li key={m.at} className="flex items-center gap-3 rounded-2xl bg-white/[.05] py-2 pl-4 pr-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span className="flex-1">{m.text}</span>
                  <button onClick={() => (forgetMemory(m.at), refresh())} aria-label={`${t("forget")}: ${m.text}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                    <TrashIcon width={18} height={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button onClick={openTalk} className="flex items-center justify-center gap-2 self-start rounded-full px-6 py-3 font-semibold text-black" style={{ background: "var(--accent)" }}>
            <WaveIcon width={18} height={18} strokeWidth={2.4} /> {t("talk_open")}
          </button>
        </Card>
      </div>

      <ReminderCard t={t} lang={lang} />

      <Card className="sm:flex-row sm:items-center sm:justify-between">
        <p className="t-body flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          {t("on_device")}
        </p>
        <button
          onClick={() => {
            if (!window.confirm(t("clear_confirm"))) return;
            clearProgress();
            router.push("/");
          }}
          className="self-start rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/70 hover:border-red-400/60 hover:text-red-300"
        >
          {t("clear_data")}
        </button>
      </Card>
    </Page>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl bg-white/[.05] px-4 py-3">
      <dt className="text-xs text-white/45">{k}</dt>
      <dd className="mt-0.5 font-semibold">{v}</dd>
    </div>
  );
}

