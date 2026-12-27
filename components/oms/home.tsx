"use client";

import { InViewTitle } from "@/components/arc/in-view-title/in-view-title";
import { ActionButton, ChartIcon, EditIcon, WaveIcon } from "./icons";
import { PAGE } from "./nav";
import { Welcome } from "./welcome";
import { AppShell, isNewVisitor, useShell } from "./app-shell";
import type { LangCode } from "@/lib/sarvam/languages";
import { SessionList, StartSession, blockHref } from "./session";
import { todaySession } from "@/lib/progress/session";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { basePlan, dayKey, repsByDay, splitTarget, summary, type Challenge, type Exercise } from "@/lib/progress/plan";
import { loadProgress, setChallenge } from "@/lib/progress/store";
import { MealLog } from "./meal-log";
import { suggestPlan } from "@/lib/progress/profile";
import { ui } from "@/lib/i18n/ui";
import { EX, EXERCISE_IDS } from "@/lib/exercises";
import { CheckInCard, CheckInReply, RestWalk } from "./checkin";
import { saveCheckIn } from "@/lib/progress/store";
import type { CheckInResponse } from "@/app/api/checkin/route";

type T = ReturnType<typeof ui>;
const exName = (t: T, e: Exercise) => t(EX[e].plural);
const GOALS = Object.fromEntries(EXERCISE_IDS.map(e => [e, EX[e].goals])) as Record<Exercise, number[]>;

/** Home: today's target, the goal plan, streak and recent workouts. Progress lives in localStorage. */
export function Home() {
  return (
    <AppShell tabs="auto">
      <HomeScreen />
    </AppShell>
  );
}

function HomeScreen() {
  const { progress, refresh, picked, now, openTalk } = useShell();
  const c = progress.challenge;
  const exercise: Exercise = c?.exercise ?? "squat";
  const s = summary(progress, now, exercise);
  // Anna's voice before they pick a language: Tamil, as before. Text falls back to English.
  const lang = picked ?? "ta-IN";
  const t = ui(picked ?? "en-IN");
  const [mealOpen, setMealOpen] = useState(false);
  const [pickOwn, setPickOwn] = useState(false);
  const [reply, setReply] = useState<CheckInResponse | null>(null);
  const [redo, setRedo] = useState(false);
  /** The session link that starts by itself after the check-in, unless they say not now. */
  const [autoStart, setAutoStart] = useState<string | null>(null);
  const profile = progress.profile;
  const proteinGoal = profile ? suggestPlan(profile).proteinG : null;
  const todayMeals = (progress.meals ?? []).filter(m => m.day === dayKey(now));

  return (
    <>
    {isNewVisitor(progress) && !pickOwn ? (
      <main className={PAGE}>
        <Welcome t={t} lang={(picked ?? "en-IN") as LangCode} onTalk={openTalk} />
      </main>
    ) : (
    <main className={`${PAGE} grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start`}>
      <div className="flex flex-col gap-6">
      {profile?.name && <InViewTitle as="h1" className="text-[1.75rem] font-semibold leading-tight sm:text-3xl" text={t("hi_name", { name: profile.name })} />}

      {s.promisedToday && s.doneToday === 0 && (
        <p className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-subtle)] px-5 py-3 text-lg">
          {t("promised")}
        </p>
      )}

      {c && s.challenge && (!s.checkin || redo) && (
        <CheckInCard
          t={t}
          lang={lang}
          s={s}
          proteinGoal={proteinGoal}
          who={profile}
          onDone={(r, spoken) => {
            setReply(r);
            setRedo(false);
            refresh();
            // Hands-off: once anna has finished her reply, today's session starts by itself (not on a rest day).
            const p = loadProgress();
            const when = new Date();
            const first = todaySession(p, when)?.next;
            if (summary(p, when, exercise).challenge?.rest || !first) return;
            spoken.then(() => setAutoStart(blockHref(first, lang)));
          }}
        />
      )}
      {autoStart && <AutoStart t={t} href={autoStart} onCancel={() => setAutoStart(null)} />}
      {c && s.challenge && s.checkin && !redo && (reply?.text || s.checkin.reply) && (
        <CheckInReply t={t} text={reply?.text || s.checkin.reply!} audio={reply?.audio ?? null} onRedo={() => setRedo(true)} />
      )}

      {c && s.challenge ? (
        <TodayCard t={t} c={c} s={s} lang={lang} now={now} progress={progress}
          onRefresh={refresh}
          onRestAnyway={() => {
            if (s.checkin) saveCheckIn(s.checkin.day, { ...s.checkin, feeling: "okay", reply: undefined });
            setReply(null);
            refresh();
          }}
        />
      ) : !pickOwn ? (
        <section className="flex flex-col gap-5 rounded-3xl bg-white/5 p-7">
          <div>
            <p className="text-2xl font-bold">{t("plan_card_title")}</p>
            <p className="mt-1 text-white/60">{t("plan_card_body")}</p>
          </div>
          <Link
            href="/setup"
            className="rounded-full px-8 py-4 text-center text-xl font-semibold text-black"
            style={{ background: "var(--accent)" }}
          >
            {t("make_plan")}
          </Link>
          <button onClick={() => setPickOwn(true)} className="text-white/50 underline-offset-4 hover:underline">
            {t("pick_own")}
          </button>
        </section>
      ) : (
        <GoalPicker
          t={t}
          onStart={(ex, goal, days) => {
            setChallenge({ exercise: ex, goal, days, startedOn: dayKey(now) });
            refresh();
          }}
        />
      )}

      </div>

      <aside className="flex flex-col gap-6">
      <WeekCard t={t} progress={progress} now={now} streak={s.streak} />
      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/food" className="flex flex-col">
            <span className="t-label">{t("protein_today")}</span>
            <span className="mt-1 text-4xl font-bold tabular-nums">
              {s.proteinToday}
              {proteinGoal && <span className="text-2xl text-white/45"> / {proteinGoal}</span>} g
            </span>
          </Link>
          <button
            onClick={() => setMealOpen(true)}
            className="flex items-center gap-3 rounded-full bg-white/10 px-5 py-3 text-left text-base font-semibold hover:bg-white/15"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            {t("tell_meal")}
          </button>
        </div>
        {todayMeals.length > 0 && (
          <ul className="flex flex-col gap-1 text-white/70">
            {todayMeals.map(m => (
              <li key={m.at + m.meal} className="flex justify-between gap-4">
                <span>{t(`meal_${m.meal}`)}</span>
                <span className="truncate text-right">
                  {m.items.map(i => (i.quantity > 1 ? `${i.quantity} ${i.native}` : i.native)).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {mealOpen && (
        <MealLog lang={lang} onClose={() => setMealOpen(false)} onSaved={() => (setMealOpen(false), refresh())} />
      )}

      <button
        onClick={openTalk}
        className="flex items-center gap-4 rounded-3xl bg-white/5 p-5 text-left transition-colors hover:bg-white/[.08]"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-black" style={{ background: "var(--accent)" }}>
          <WaveIcon width={24} height={24} strokeWidth={2.4} />
        </span>
        <span className="flex flex-col">
          <span className="t-title text-lg">{t("talk_open")}</span>
          <span className="t-small">{t("talk_sub")}</span>
        </span>
      </button>

      <Link href={`/workout?ex=${exercise}&lang=${lang}`} className="text-center text-white/50 underline-offset-4 hover:underline">
        {t("quick_workout")}
      </Link>
      </aside>
    </main>
    )}
    </>
  );
}

/** "Starting today's session" with a short countdown, so they can stay put if they want. */
function AutoStart({ t, href, onCancel }: { t: T; href: string; onCancel: () => void }) {
  const router = useRouter();
  const [left, setLeft] = useState(4);
  useEffect(() => {
    if (left <= 0) return router.push(href); // client navigation keeps the tap's permission to play sound
    const id = setTimeout(() => setLeft(n => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, href, router]);
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-[var(--accent)]/50 bg-[var(--accent-subtle)] px-6 py-5">
      <span className="t-display text-5xl tabular-nums" style={{ color: "var(--accent)" }}>{Math.max(left, 0)}</span>
      <p className="t-title flex-1">{t("auto_start")}</p>
      <button onClick={onCancel} className="rounded-full border border-white/25 px-5 py-2.5 font-semibold hover:bg-white/10">
        {t("not_now")}
      </button>
    </div>
  );
}

function TodayCard({
  t,
  c,
  s,
  lang,
  now,
  progress,
  onRestAnyway,
  onRefresh,
}: {
  t: T;
  c: Challenge;
  s: ReturnType<typeof summary>;
  lang: string;
  now: Date;
  progress: ReturnType<typeof loadProgress>;
  onRestAnyway: () => void;
  onRefresh: () => void;
}) {
  const ch = s.challenge!;
  const left = Math.max(0, ch.target - s.doneToday);
  const next = left > 0 ? splitTarget(left) : { sets: 1, reps: Math.max(5, Math.round(ch.target / 4)) };
  const today = todaySession(progress, now);
  const blocks = today?.blocks ?? [];
  const done = today?.done ?? [];
  const firstOpen = today?.next;
  const pct = ch.target ? Math.min(100, Math.round((s.doneToday / ch.target) * 100)) : 100;

  return (
    <section className="flex flex-col gap-6 rounded-3xl bg-white/5 p-6 sm:p-7">
      {ch.rest && s.checkin ? (
        <RestWalk t={t} lang={lang} checkin={s.checkin} onChange={onRefresh} onWorkOut={onRestAnyway} />
      ) : (
      <>
      <div className="flex items-end gap-4">
        <span className="text-[96px] font-bold leading-none sm:text-[120px] tabular-nums" style={{ color: "var(--accent)" }}>
          {s.doneToday}
        </span>
        <span className="whitespace-nowrap pb-4 text-4xl font-bold text-white/80">/ {ch.target}</span>
        <span className="t-body pb-5">{t("ex_today", { ex: exName(t, c.exercise) })}</span>
      </div>
      {ch.why && ch.why !== "same" && (
        <p className="t-small -mt-3">
          {t(`why_${ch.why}`)}
          {ch.target !== ch.base && <span className="text-white/40"> · {t("plan_said", { n: ch.base })}</span>}
        </p>
      )}
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: "var(--accent)" }} />
      </div>
      </>
      )}

      {!ch.rest && <SessionList t={t} blocks={blocks} done={done} minutes={progress.profile?.minutes} />}
      {!ch.rest &&
        (firstOpen ? (
          <StartSession t={t} href={blockHref(firstOpen, lang)} label={done.some(Boolean) ? t("continue_session", { ex: exName(t, firstOpen.exercise), sets: firstOpen.sets, reps: firstOpen.reps }) : undefined} />
        ) : (
          <StartSession t={t} href={`/workout?ex=${c.exercise}&sets=${next.sets}&reps=${next.reps}&lang=${lang}&go=1`} label={t("target_hit")} />
        ))}
    </section>
  );
}

/** The build-up plan, day by day. */
export function PlanDays({ t, c, s, now, progress, onReset }: { t: T; c: Challenge; s: ReturnType<typeof summary>; now: Date; progress: ReturnType<typeof loadProgress>; onReset: () => void }) {
  const ch = s.challenge!;
  const plan = basePlan(c);
  const byDay = repsByDay(progress.workouts, c.exercise);
  const start = new Date(`${c.startedOn}T12:00:00`);
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="t-small">
          {t("today_header", { d: Math.min(ch.day, c.days), days: c.days, goal: c.goal, ex: exName(t, c.exercise) })}
        </p>
        <ActionButton icon={<EditIcon width={16} height={16} />} onClick={onReset} className="min-h-9 shrink-0 px-3 py-1.5 text-sm">
          {t("change_goal")}
        </ActionButton>
      </div>

      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${c.days}, minmax(0, 1fr))` }}>
        {plan.map((target, i) => {
          const d = dayKey(new Date(start.getTime() + i * 86_400_000));
          const done = byDay.get(d) ?? 0;
          const isToday = d === dayKey(now);
          return (
            <div
              key={d}
              className="flex flex-col items-center gap-1 rounded-xl border-2 py-2.5"
              style={{ borderColor: isToday ? "var(--accent)" : "transparent", background: "rgb(255 255 255 / .04)" }}
            >
              <span className="text-xs text-white/50">{t("day_n", { n: i + 1 })}</span>
              <span className="text-lg font-bold tabular-nums">{done >= target ? "✓" : done || "·"}</span>
              <span className="text-xs text-white/40">{target}</span>
            </div>
          );
        })}
      </div>

    </section>
  );
}

function GoalPicker({ t, onStart }: { t: T; onStart: (ex: Exercise, goal: number, days: number) => void }) {
  const [ex, setEx] = useState<Exercise>("squat");
  const [goal, setGoal] = useState(100);
  const [days, setDays] = useState(5);
  return (
    <section className="flex flex-col gap-6 rounded-3xl bg-white/5 p-7">
      <div>
        <p className="text-2xl font-bold">{t("pick_goal")}</p>
        <p className="text-white/60">{t("pick_goal_sub")}</p>
      </div>
      <Row>
        {EXERCISE_IDS.map(e => (
          <Pill key={e} on={e === ex} onClick={() => (setEx(e), setGoal(GOALS[e][1]))}>
            {exName(t, e)}
          </Pill>
        ))}
      </Row>
      <Row>
        {GOALS[ex].map(g => (
          <Pill key={g} on={g === goal} onClick={() => setGoal(g)}>
            {t("work_up_to", { g })}
          </Pill>
        ))}
      </Row>
      <Row>
        {[5, 7].map(d => (
          <Pill key={d} on={d === days} onClick={() => setDays(d)}>
            {t("by_day", { d })}
          </Pill>
        ))}
      </Row>
      <button
        onClick={() => onStart(ex, goal, days)}
        className="rounded-full px-8 py-4 text-xl font-semibold text-black"
        style={{ background: "var(--accent)" }}
      >
        {t("start_goal", { g: goal, ex: exName(t, ex) })}
      </button>
      <p className="-mt-2 text-center text-white/50">
        {t("each_day", { ex: t(EX[ex].label), ramp: basePlan({ exercise: ex, goal, days, startedOn: "" }).join(" → ") })}
      </p>
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-3">{children}</div>;
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border-2 px-5 py-2 text-lg font-semibold transition-colors"
      style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .15)", background: on ? "var(--accent-subtle)" : "transparent" }}
    >
      {children}
    </button>
  );
}

/** Small card on Today: this week's days and reps, a door into Progress. */
function WeekCard({ t, progress, now, streak }: { t: T; progress: ReturnType<typeof loadProgress>; now: Date; streak: number }) {
  const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(now.getTime() - (6 - i) * 86_400_000)));
  const reps = new Map<string, number>();
  for (const w of progress.workouts) reps.set(dayKey(w.at), (reps.get(dayKey(w.at)) ?? 0) + w.totalReps);
  const week = days.reduce((n, d) => n + (reps.get(d) ?? 0), 0);
  const max = Math.max(1, ...days.map(d => reps.get(d) ?? 0));
  return (
    <Link href="/progress" className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6 transition-colors hover:bg-white/[.08]">
      <div className="flex items-start justify-between gap-3">
        <span className="flex flex-col">
          <span className="t-label">{t("week_reps")}</span>
          <span className="mt-1 text-4xl font-bold tabular-nums">{week}</span>
        </span>
        <span className="flex items-center gap-2 text-sm font-semibold text-white/60">
          {streak > 0 && t("streak", { n: streak })}
          <ChartIcon width={18} height={18} className="text-[var(--accent)]" />
        </span>
      </div>
      <div className="flex h-20 items-end gap-2">
        {days.map(d => {
          const n = reps.get(d) ?? 0;
          return (
            <span key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span
                className="w-full rounded-md"
                style={{ height: `${Math.max(8, (n / max) * 75)}%`, background: n ? "var(--accent)" : "rgb(255 255 255 / .08)", opacity: d === dayKey(now) ? 1 : n ? 0.75 : 1 }}
              />
              <span className="text-[11px] text-white/45">{new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", { weekday: "narrow" })}</span>
            </span>
          );
        })}
      </div>
    </Link>
  );
}
