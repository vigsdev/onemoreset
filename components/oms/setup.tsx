"use client";

import { InViewTitle } from "@/components/arc/in-view-title/in-view-title";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { ActionButton, EditIcon, HomeIcon, ReplayIcon } from "./icons";
import { NavBar, PAGE } from "./nav";
import { SessionList } from "./session";
import { VoiceSetup } from "./voice-setup";
import { MINUTES, buildSession, type Minutes } from "@/lib/progress/session";
import { EX, EXERCISE_IDS } from "@/lib/exercises";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import type { PlanRequest, PlanResponse } from "@/app/api/plan/route";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { basePlan, dayKey, type Exercise } from "@/lib/progress/plan";
import { AGES, WHYS, planToChallenge, suggestPlan, type AgeBand, type Profile, type Why } from "@/lib/progress/profile";
import { ui, type UiKey } from "@/lib/i18n/ui";
import { loadProgress, saveProfile, setChallenge } from "@/lib/progress/store";

type Step = "lang" | "voice" | "name" | "age" | "why" | "minutes" | "weight" | "check";
const ORDER: Step[] = ["lang", "voice", "name", "age", "why", "minutes", "weight", "check"];
const ASK: Record<Step, UiKey> = { lang: "ask_lang", voice: "ask_voice", name: "ask_name", age: "ask_age", why: "ask_why", minutes: "ask_minutes", weight: "ask_weight", check: "ask_check" };
const exName = (t: ReturnType<typeof ui>, e: Exercise) => t(EX[e].plural);

/** First-run setup: a few questions, a 30-second check, then a plan anna explains out loud. */
export function Setup() {
  // Progress lives in localStorage, outside React. Next keeps visited pages mounted (Activity), so start fresh
  // on each new visit: otherwise coming back from a workout shows the numbers from before it.
  const { bfcacheId } = useRouter();
  return <SetupScreen key={bfcacheId} />;
}

function SetupScreen() {
  use(browser("The profile is stored in localStorage."));
  const router = useRouter();
  const params = useSearchParams();
  const saved = useState(() => loadProgress().profile)[0];
  const navLang = useState(() => loadProgress().lang)[0];
  // From the first try on the welcome: language already chosen and the check done, so anna asks straight away.
  const fromTry = params.get("from") === "try";
  const baseline = useState(() => saved?.baseline ?? loadProgress().baseline ?? {})[0];
  const [step, setStep] = useState<Step>(fromTry ? "voice" : "lang");
  // The profile the plan is built from: the saved one when coming back from the 30-second check.
  const [planFor, setPlanFor] = useState<Profile | null>(() => (params.get("step") === "plan" && saved ? saved : null));
  const [lang, setLang] = useState<LangCode>(() => {
    const l = params.get("lang");
    return l && l in LANGUAGES ? (l as LangCode) : (((saved?.lang ?? navLang) as LangCode) ?? "ta-IN");
  });
  const [name, setName] = useState(saved?.name ?? "");
  const [age, setAge] = useState<AgeBand | null>(saved?.age ?? null);
  const [why, setWhy] = useState<Why | null>(saved?.why ?? null);
  const [weight, setWeight] = useState(saved?.weightKg ? String(saved.weightKg) : "");
  const [minutes, setMinutes] = useState<Minutes | null>(saved?.minutes ?? null);

  type Answers = { name: string; age: AgeBand | null; why: Why | null; minutes: Minutes | null; weight: string };
  /** The profile from the answers; `over` carries answers set this moment, before React state catches up. */
  const profile = (over: Partial<Answers> = {}): Profile => {
    const a: Answers = { name, age, why, minutes, weight, ...over };
    return {
    name: a.name.trim(),
    age: a.age ?? "30s",
    why: a.why ?? "start",
    weightKg: Number(a.weight) >= 30 && Number(a.weight) <= 200 ? Math.round(Number(a.weight)) : undefined,
    lang,
    minutes: a.minutes ?? 10,
    baseline,
    createdAt: saved?.createdAt ?? new Date().toISOString(),
    };
  };
  const t = ui(lang);
  /** Goes to a step; the 30-second check is skipped when it's already done, straight to the plan. */
  const goTo = (s: Step, over?: Partial<Answers>) => {
    if (s === "check" && baseline.squat !== undefined) {
      const p = profile(over);
      saveProfile(p);
      return setPlanFor(p);
    }
    setStep(s);
  };
  const next = () => goTo(ORDER[ORDER.indexOf(step) + 1]);
  const back = () => setStep(ORDER[ORDER.indexOf(step) - 1] ?? "lang");

  if (planFor) return <PlanStep saved={planFor} onDone={() => router.push("/")} onRedo={() => (setPlanFor(null), setStep("lang"))} />;

  const i = ORDER.indexOf(step);
  return (
    <>
    <NavBar right={<span className="t-small">{t("step_of", { i: i + 1, n: ORDER.length })}</span>} />
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-8 sm:px-8 sm:py-12">
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${((i + 1) / ORDER.length) * 100}%`, background: "var(--accent)" }} />
      </div>

      <InViewTitle key={step} as="h1" className="t-heading" text={step === "lang" ? "மொழி · भाषा · Language" : t(ASK[step])} />

      {step === "lang" && (
        <Grid>
          {(Object.keys(LANGUAGES) as LangCode[]).map(code => (
            <Option key={code} on={code === lang} onClick={() => (setLang(code), next())}>
              {LANGUAGES[code].label}
              <span className="t-small mt-1 block font-normal">{LANGUAGES[code].english}</span>
            </Option>
          ))}
        </Grid>
      )}

      {step === "voice" && (
        <VoiceSetup
          t={t}
          lang={lang}
          onType={next}
          onFilled={f => {
            const now = { name: f.name ?? name, age: f.age ?? age, why: f.why ?? why, minutes: f.minutes ?? minutes, weight: f.weightKg ? String(f.weightKg) : weight };
            if (f.name) setName(f.name);
            if (f.age) setAge(f.age);
            if (f.why) setWhy(f.why);
            if (f.minutes) setMinutes(f.minutes);
            if (f.weightKg) setWeight(String(f.weightKg));
            // Ask only what is still missing; weight is optional, so skip it when the rest is there.
            const missing = (["name", "age", "why", "minutes"] as const).find(k => !now[k]);
            goTo(missing ?? "check", now);
          }}
        />
      )}

      {step === "name" && (
        <form onSubmit={e => (e.preventDefault(), next())} className="flex flex-col gap-4">
          <label className="sr-only" htmlFor="name">{t("name_placeholder")}</label>
          <input
            id="name"
            autoFocus
            value={name}
            onChange={e => setName(e.target.value.slice(0, 40))}
            placeholder={t("name_placeholder")}
            className="h-16 rounded-2xl bg-white/5 px-5 text-2xl outline-none placeholder:text-white/30 focus:ring-2 focus:ring-[var(--accent)]"
          />
          <Primary disabled={!name.trim()}>{t("next")}</Primary>
        </form>
      )}

      {step === "age" && (
        <Grid>
          {AGES.map(a => (
            <Option key={a} on={a === age} onClick={() => (setAge(a), next())}>
              {t(`age_${a}`)}
            </Option>
          ))}
        </Grid>
      )}

      {step === "why" && (
        <Grid>
          {WHYS.map(w => (
            <Option key={w} on={w === why} onClick={() => (setWhy(w), next())}>
              {t(`why_${w}`)}
            </Option>
          ))}
        </Grid>
      )}

      {step === "minutes" && (
        <>
          <p className="t-body -mt-4">{t("minutes_note")}</p>
          <Grid>
            {MINUTES.map(m => (
              <Option key={m} on={m === minutes} onClick={() => (setMinutes(m), next())}>
                {t("min_n", { n: m })}
                <span className="t-small mt-1 block font-normal">{t(`min_${m}`)}</span>
              </Option>
            ))}
          </Grid>
        </>
      )}

      {step === "weight" && (
        <form onSubmit={e => (e.preventDefault(), next())} className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="weight">{t("weight_label")}</label>
            <input
              id="weight"
              autoFocus
              inputMode="numeric"
              value={weight}
              onChange={e => setWeight(e.target.value.replace(/\D/g, "").slice(0, 3))}
              placeholder="65"
              className="h-16 w-40 rounded-2xl bg-white/5 px-5 text-2xl tabular-nums outline-none placeholder:text-white/30 focus:ring-2 focus:ring-[var(--accent)]"
            />
            <span className="t-title text-white/60">kg</span>
          </div>
          <p className="t-body">{t("weight_note")}</p>
          <Primary>{weight ? t("next") : t("skip")}</Primary>
        </form>
      )}

      {step === "check" && (
        <div className="flex flex-col gap-5">
          <p className="t-title font-normal text-white/85">{t("check_body")}</p>
          <ul className="t-body flex flex-col gap-1">
            <li>{t("tip_sideways")}</li>
            <li>{t("tip_body")}</li>
            <li>{t("tip_pain")}</li>
          </ul>
          <Primary
            onClick={() => {
              saveProfile(profile());
              router.push(`/workout?test=1&ex=squat&lang=${lang}`);
            }}
          >
            {t("check_start")}
          </Primary>
          <button
            onClick={() => {
              const p = profile();
              saveProfile(p);
              setPlanFor(p);
            }}
            className="text-white/50 underline-offset-4 hover:underline"
          >
            {t("check_skip")}
          </button>
        </div>
      )}

      {step !== "lang" && (
        <button onClick={back} className="self-start text-white/40 hover:text-white/70">
          {t("back")}
        </button>
      )}
    </main>
    </>
  );
}

function PlanStep({ saved, onDone, onRedo }: { saved: Profile; onDone: () => void; onRedo: () => void }) {
  const lang = saved.lang as LangCode;
  const t = ui(lang);
  const suggested = useState(() => suggestPlan(saved))[0];
  const [exercise, setExercise] = useState<Exercise>(suggested.exercise);
  const [goal, setGoal] = useState(suggested.goal);
  const [days, setDays] = useState(suggested.days);
  const [editing, setEditing] = useState(false);
  const [minutes, setMinutes] = useState<Minutes>(saved.minutes ?? 10);
  const [line, setLine] = useState<PlanResponse | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ramp = basePlan({ exercise, goal, days, startedOn: "" });
  const dayOne = buildSession({ age: saved.age, why: saved.why, minutes }, exercise, ramp[0]);

  // Anna explains the suggested plan once, as soon as it's ready.
  useEffect(() => {
    const session = buildSession({ age: saved.age, why: saved.why, minutes: saved.minutes ?? 10 }, suggested.exercise, suggested.firstDay);
    const req: PlanRequest = { lang, name: saved.name, age: saved.age, why: saved.why, tested: saved.baseline.squat, plan: suggested, session };
    let live = true;
    fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) })
      .then(r => (r.ok ? (r.json() as Promise<PlanResponse>) : null))
      .then(r => {
        if (!live || !r) return;
        setLine(r);
        audio.current = new Audio(r.audio);
        audio.current.play().catch(() => {}); // blocked until a tap on some browsers: the play button covers that
      })
      .catch(() => {});
    return () => {
      live = false;
      audio.current?.pause();
    };
  }, [lang, saved, suggested]);

  const accept = () => {
    audio.current?.pause();
    saveProfile({ ...saved, minutes });
    setChallenge(planToChallenge({ ...suggested, exercise, goal, days }, dayKey(new Date())));
    onDone();
  };

  return (
    <>
    <NavBar />
    <main className={`${PAGE} grid gap-8 lg:grid-cols-2 lg:items-start`}>
      <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <p className="t-label normal-case tracking-normal">{saved.name ? t("plan_for", { name: saved.name }) : t("plan_for_anon")}</p>
        <InViewTitle as="h1" className="t-heading" text={t("plan_goal", { goal, ex: exName(t, exercise) })} />
        <p className="t-heading text-white/55">{t("plan_by", { days })}</p>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
        {ramp.map((n, i) => (
          <div key={i} className="flex flex-col items-center gap-1 rounded-2xl bg-white/5 py-3">
            <span className="t-small text-xs">{t("day_n", { n: i + 1 })}</span>
            <span className="text-lg font-bold tabular-nums" style={{ color: i === ramp.length - 1 ? "var(--accent)" : undefined }}>
              {n}
            </span>
          </div>
        ))}
      </div>

      {!line && (
        <div className="flex items-center gap-4 rounded-2xl px-5 py-4" style={{ background: "var(--accent-subtle)" }}>
          <span aria-hidden className="h-11 w-11 shrink-0 animate-pulse rounded-full" style={{ background: "var(--accent)", opacity: 0.6 }} />
          <TextShimmer className="t-body">{t("plan_thinking", { name: saved.name || "" }).trim()}</TextShimmer>
        </div>
      )}
      {line && (
        <button
          onClick={() => audio.current && ((audio.current.currentTime = 0), audio.current.play())}
          className="t-body flex items-start gap-4 rounded-2xl px-5 py-4 text-left text-white/90"
          style={{ background: "var(--accent-subtle)" }}
          aria-label={t("plan_play_again")}
        >
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-black" style={{ background: "var(--accent)" }}>
            <ReplayIcon />
          </span>
          <span className="flex flex-col gap-1">
            <span>“{line.text}”</span>
            <span className="text-sm font-semibold text-[var(--accent)]">{t("play_again")}</span>
          </span>
        </button>
      )}

      <ul className="t-body flex flex-col gap-2">
        {suggested.reasons.map(r => (
          <li key={r.key}>· {t(r.key, { n: r.n ?? "" })}</li>
        ))}
      </ul>

      </div>

      <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6">
        <p className="t-label">{t("day_n", { n: 1 })}</p>
        <SessionList t={t} blocks={dayOne} minutes={minutes} />
      </section>

      {editing && (
        <div className="flex flex-col gap-4 rounded-3xl bg-white/5 p-5">
          <Row label={t("edit_exercise")}>
            {EXERCISE_IDS.map(e => (
              <Chip key={e} on={e === exercise} onClick={() => setExercise(e)}>{exName(t, e)}</Chip>
            ))}
          </Row>
          <Row label={t("edit_goal")}>
            <Stepper value={goal} onChange={v => setGoal(Math.min(200, Math.max(10, v)))} step={5} labels={[t("less"), t("more")]} />
          </Row>
          <Row label={t("edit_minutes")}>
            {MINUTES.map(m => (
              <Chip key={m} on={m === minutes} onClick={() => setMinutes(m)}>{m}</Chip>
            ))}
          </Row>
          <Row label={t("edit_days")}>
            {[5, 7].map(d => (
              <Chip key={d} on={d === days} onClick={() => setDays(d)}>{d}</Chip>
            ))}
          </Row>
        </div>
      )}

      <div className="flex gap-3">
        {!editing && (
          <button onClick={() => setEditing(true)} className="flex h-14 items-center gap-2 rounded-2xl bg-white/10 px-5 font-semibold">
            <EditIcon className="text-[var(--accent)]" />
            {t("change_it")}
          </button>
        )}
        <button onClick={accept} className="h-14 flex-1 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
          {editing ? t("save_plan") : t("sounds_good")}
        </button>
      </div>
      <p className="t-small">{t("plan_disclaimer")}</p>
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={<ReplayIcon />} onClick={onRedo}>
          {t("redo_setup")}
        </ActionButton>
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-base font-semibold text-white/90 hover:bg-white/15">
          <HomeIcon className="text-[var(--accent)]" />
          {t("home")}
        </Link>
      </div>
      </div>
    </main>
    </>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>;
}

function Option({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="min-h-16 rounded-2xl border-2 px-5 py-4 text-left text-lg font-semibold transition-colors"
      style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .12)", background: on ? "var(--accent-subtle)" : "rgb(255 255 255 / .03)" }}
    >
      {children}
    </button>
  );
}

function Primary({ children, disabled, onClick }: { children: React.ReactNode; disabled?: boolean; onClick?: () => void }) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={disabled}
      className="h-14 rounded-2xl text-lg font-semibold text-black disabled:opacity-40"
      style={{ background: "var(--accent)" }}
    >
      {children}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="t-small">{label}</span>
      <span className="flex gap-2">{children}</span>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="h-11 rounded-full border-2 px-4 font-semibold"
      style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .15)", background: on ? "var(--accent-subtle)" : "transparent" }}
    >
      {children}
    </button>
  );
}

function Stepper({ value, onChange, step, labels }: { value: number; onChange: (v: number) => void; step: number; labels: [string, string] }) {
  return (
    <span className="flex items-center gap-3">
      <button onClick={() => onChange(value - step)} aria-label={labels[0]} className="h-11 w-11 rounded-full bg-white/10 text-xl">−</button>
      <span className="w-12 text-center text-xl font-bold tabular-nums">{value}</span>
      <button onClick={() => onChange(value + step)} aria-label={labels[1]} className="h-11 w-11 rounded-full bg-white/10 text-xl">+</button>
    </span>
  );
}
