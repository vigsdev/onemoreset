"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { browser } from "react-dom";
import { basePlan, dayKey, repsByDay, splitTarget, summary, type Challenge, type Exercise } from "@/lib/progress/plan";
import { loadProgress, setChallenge } from "@/lib/progress/store";
import { MealLog } from "./meal-log";
import { suggestPlan } from "@/lib/progress/profile";

const NAME: Record<Exercise, string> = { squat: "squats", pushup: "push-ups" };
const GOALS: Record<Exercise, number[]> = { squat: [50, 100, 150], pushup: [20, 30, 50] };

/** Home: today's target, the goal plan, streak and recent workouts. Progress lives in localStorage. */
export function Home() {
  // Progress lives in localStorage, outside React. Next keeps visited pages mounted (Activity), so start fresh
  // on each new visit: otherwise coming back from a workout shows the numbers from before it.
  const { bfcacheId } = useRouter();
  return <HomeScreen key={bfcacheId} />;
}

function HomeScreen() {
  use(browser("Progress is stored in localStorage."));
  const [now] = useState(() => new Date());
  const [progress, setProgress] = useState(() => loadProgress());
  const c = progress.challenge;
  const exercise: Exercise = c?.exercise ?? "squat";
  const s = summary(progress, now, exercise);
  const lang = progress.workouts.at(-1)?.lang ?? progress.profile?.lang ?? "ta-IN";
  const refresh = () => setProgress(loadProgress());
  const [mealOpen, setMealOpen] = useState(false);
  const [pickOwn, setPickOwn] = useState(false);
  const profile = progress.profile;
  const proteinGoal = profile ? suggestPlan(profile).proteinG : null;
  const todayMeals = (progress.meals ?? []).filter(m => m.day === dayKey(now));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 p-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            <span style={{ color: "var(--accent)" }}>⚡</span> OneMoreSet
          </h1>
          {profile?.name && <p className="mt-1 text-white/55">Hi, {profile.name}</p>}
        </div>
        {s.streak > 0 && (
          <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">🔥 {s.streak}-day streak</span>
        )}
      </header>

      {s.promisedToday && s.doneToday === 0 && (
        <p className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-subtle)] px-5 py-3 text-lg">
          You told anna you&apos;d be here today 🤝
        </p>
      )}

      {c && s.challenge ? (
        <TodayCard c={c} s={s} lang={lang} now={now} progress={progress} onReset={() => (setChallenge(undefined), refresh())} />
      ) : !pickOwn ? (
        <section className="flex flex-col gap-5 rounded-3xl bg-white/5 p-7">
          <div>
            <p className="text-2xl font-bold">Get a plan made for you</p>
            <p className="mt-1 text-white/60">A few questions and a 30-second squat check. Anna builds your plan from there.</p>
          </div>
          <Link
            href="/setup"
            className="rounded-full px-8 py-4 text-center text-xl font-semibold text-black"
            style={{ background: "var(--accent)" }}
          >
            Make my plan
          </Link>
          <button onClick={() => setPickOwn(true)} className="text-white/50 underline-offset-4 hover:underline">
            Or pick a goal yourself
          </button>
        </section>
      ) : (
        <GoalPicker
          onStart={(ex, goal, days) => {
            setChallenge({ exercise: ex, goal, days, startedOn: dayKey(now) });
            refresh();
          }}
        />
      )}

      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
        <div className="flex items-center justify-between gap-4">
          <span className="flex flex-col">
            <span className="text-sm font-medium uppercase tracking-wide text-white/50">Protein today</span>
            <span className="text-4xl font-bold tabular-nums">
              {s.proteinToday}
              {proteinGoal && <span className="text-2xl text-white/45"> / {proteinGoal}</span>} g
            </span>
          </span>
          <button
            onClick={() => setMealOpen(true)}
            className="flex items-center gap-3 rounded-2xl bg-white/10 px-5 py-3 text-lg font-semibold hover:bg-white/15"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            Tell anna what you ate
          </button>
        </div>
        {todayMeals.length > 0 && (
          <ul className="flex flex-col gap-1 text-white/70">
            {todayMeals.map(m => (
              <li key={m.at + m.meal} className="flex justify-between gap-4">
                <span className="capitalize">{m.meal}</span>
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

      {progress.workouts.length > 0 && (
        <section className="flex flex-col gap-3">
          <p className="text-sm font-medium uppercase tracking-wide text-white/50">Recent workouts</p>
          {[...progress.workouts]
            .reverse()
            .slice(0, 4)
            .map(w => (
              <div key={w.at} className="flex items-center justify-between rounded-2xl bg-white/5 px-5 py-3">
                <span className="text-white/70">
                  {new Date(w.at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <span className="font-semibold">
                  {w.totalReps} {NAME[w.exercise]} · {w.sets.length} sets · form {w.formScore}
                  {w.bonusSets > 0 && " 🔥"}
                </span>
              </div>
            ))}
        </section>
      )}

      <Link href={`/workout?ex=${exercise}&lang=${lang}`} className="text-center text-white/50 underline-offset-4 hover:underline">
        Just a quick workout →
      </Link>
    </main>
  );
}

function TodayCard({
  c,
  s,
  lang,
  now,
  progress,
  onReset,
}: {
  c: Challenge;
  s: ReturnType<typeof summary>;
  lang: string;
  now: Date;
  progress: ReturnType<typeof loadProgress>;
  onReset: () => void;
}) {
  const ch = s.challenge!;
  const plan = basePlan(c);
  const byDay = repsByDay(progress.workouts, c.exercise);
  const left = Math.max(0, ch.target - s.doneToday);
  const next = left > 0 ? splitTarget(left) : { sets: 1, reps: Math.max(5, Math.round(ch.target / 4)) };
  const pct = Math.min(100, Math.round((s.doneToday / ch.target) * 100));
  const start = new Date(`${c.startedOn}T12:00:00`);

  return (
    <section className="flex flex-col gap-6 rounded-3xl bg-white/5 p-7">
      <div className="flex items-baseline justify-between">
        <p className="text-white/60">
          Day {Math.min(ch.day, c.days)} of {c.days} · {c.goal} {NAME[c.exercise]} a day
        </p>
        <button onClick={onReset} className="text-sm text-white/40 hover:text-white/70">
          Change goal
        </button>
      </div>

      <div className="flex items-end gap-4">
        <span className="text-[120px] font-bold leading-none tabular-nums" style={{ color: "var(--accent)" }}>
          {s.doneToday}
        </span>
        <span className="pb-4 text-4xl font-bold text-white/80">/ {ch.target}</span>
        <span className="pb-5 text-lg text-white/60">{NAME[c.exercise]} today</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: "var(--accent)" }} />
      </div>

      <div className="grid grid-cols-5 gap-2" style={{ gridTemplateColumns: `repeat(${c.days}, minmax(0, 1fr))` }}>
        {plan.map((target, i) => {
          const d = dayKey(new Date(start.getTime() + i * 86_400_000));
          const done = byDay.get(d) ?? 0;
          const isToday = d === dayKey(now);
          return (
            <div
              key={d}
              className="flex flex-col items-center gap-1 rounded-2xl border-2 py-3"
              style={{ borderColor: isToday ? "var(--accent)" : "transparent", background: "rgb(255 255 255 / .04)" }}
            >
              <span className="text-xs text-white/50">Day {i + 1}</span>
              <span className="text-xl font-bold tabular-nums">{done >= target ? "✓" : done || "·"}</span>
              <span className="text-xs text-white/40">{target}</span>
            </div>
          );
        })}
      </div>

      <Link
        href={`/workout?ex=${c.exercise}&sets=${next.sets}&reps=${next.reps}&lang=${lang}`}
        className="rounded-full px-8 py-4 text-center text-xl font-semibold text-black"
        style={{ background: "var(--accent)" }}
      >
        {left > 0 ? `Start today's workout · ${next.sets} × ${next.reps}` : "Target hit 🎉 One more set?"}
      </Link>
    </section>
  );
}

function GoalPicker({ onStart }: { onStart: (ex: Exercise, goal: number, days: number) => void }) {
  const [ex, setEx] = useState<Exercise>("squat");
  const [goal, setGoal] = useState(100);
  const [days, setDays] = useState(5);
  return (
    <section className="flex flex-col gap-6 rounded-3xl bg-white/5 p-7">
      <div>
        <p className="text-2xl font-bold">Pick a goal</p>
        <p className="text-white/60">Start easy. Anna adds a little each day until you hit it.</p>
      </div>
      <Row>
        {(["squat", "pushup"] as Exercise[]).map(e => (
          <Pill key={e} on={e === ex} onClick={() => (setEx(e), setGoal(GOALS[e][1]))}>
            {NAME[e]}
          </Pill>
        ))}
      </Row>
      <Row>
        {GOALS[ex].map(g => (
          <Pill key={g} on={g === goal} onClick={() => setGoal(g)}>
            Work up to {g} a day
          </Pill>
        ))}
      </Row>
      <Row>
        {[5, 7].map(d => (
          <Pill key={d} on={d === days} onClick={() => setDays(d)}>
            by day {d}
          </Pill>
        ))}
      </Row>
      <button
        onClick={() => onStart(ex, goal, days)}
        className="rounded-full px-8 py-4 text-xl font-semibold text-black"
        style={{ background: "var(--accent)" }}
      >
        Start: work up to {goal} {NAME[ex]} a day
      </button>
      <p className="-mt-2 text-center text-white/50">
        {NAME[ex][0].toUpperCase() + NAME[ex].slice(1)} each day: {basePlan({ exercise: ex, goal, days, startedOn: "" }).join(" → ")}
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
