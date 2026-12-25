"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import type { PlanRequest, PlanResponse } from "@/app/api/plan/route";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { basePlan, dayKey, type Exercise } from "@/lib/progress/plan";
import { AGES, AGE_LABEL, WHYS, WHY_LABEL, planToChallenge, suggestPlan, type AgeBand, type Profile, type Why } from "@/lib/progress/profile";
import { loadProgress, saveProfile, setChallenge } from "@/lib/progress/store";

type Step = "lang" | "name" | "age" | "why" | "weight" | "check";
const ORDER: Step[] = ["lang", "name", "age", "why", "weight", "check"];
const NAME: Record<Exercise, string> = { squat: "squats", pushup: "push-ups" };

const ASK: Record<Step, Record<LangCode, string>> = {
  lang: { "ta-IN": "Which language should anna speak?", "hi-IN": "Which language should anna speak?", "en-IN": "Which language should anna speak?" },
  name: { "ta-IN": "உங்க பேர் என்ன?", "hi-IN": "आपका नाम क्या है?", "en-IN": "What should anna call you?" },
  age: { "ta-IN": "உங்க வயசு?", "hi-IN": "आपकी उम्र?", "en-IN": "How old are you?" },
  why: { "ta-IN": "ஏன் workout பண்ணணும்னு நினைக்கிறீங்க?", "hi-IN": "आप workout क्यों करना चाहते हैं?", "en-IN": "Why do you want to work out?" },
  weight: { "ta-IN": "உங்க எடை? (விருப்பம்)", "hi-IN": "आपका वज़न? (ज़रूरी नहीं)", "en-IN": "Your weight? (optional)" },
  check: { "ta-IN": "எங்க இருக்கீங்கன்னு பாக்கலாம்", "hi-IN": "देखते हैं आप कहाँ हैं", "en-IN": "Let’s see where you are" },
};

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
  const [step, setStep] = useState<Step>("lang");
  // The profile the plan is built from: the saved one when coming back from the 30-second check.
  const [planFor, setPlanFor] = useState<Profile | null>(() => (params.get("step") === "plan" && saved ? saved : null));
  const [lang, setLang] = useState<LangCode>(() => (saved?.lang as LangCode) ?? "ta-IN");
  const [name, setName] = useState(saved?.name ?? "");
  const [age, setAge] = useState<AgeBand | null>(saved?.age ?? null);
  const [why, setWhy] = useState<Why | null>(saved?.why ?? null);
  const [weight, setWeight] = useState(saved?.weightKg ? String(saved.weightKg) : "");

  const profile = (): Profile => ({
    name: name.trim(),
    age: age ?? "30s",
    why: why ?? "start",
    weightKg: Number(weight) >= 30 && Number(weight) <= 200 ? Math.round(Number(weight)) : undefined,
    lang,
    baseline: saved?.baseline ?? {},
    createdAt: saved?.createdAt ?? new Date().toISOString(),
  });
  const next = () => setStep(ORDER[ORDER.indexOf(step) + 1]);
  const back = () => setStep(ORDER[ORDER.indexOf(step) - 1] ?? "lang");

  if (planFor) return <PlanStep saved={planFor} onDone={() => router.push("/")} onRedo={() => (setPlanFor(null), setStep("lang"))} />;

  const i = ORDER.indexOf(step);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-8 p-6 pt-10 sm:p-8">
      <header className="flex items-center justify-between">
        <span className="text-xl font-bold">
          <span style={{ color: "var(--accent)" }}>⚡</span> OneMoreSet
        </span>
        <span className="text-sm text-white/45">
          {i + 1} of {ORDER.length}
        </span>
      </header>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${((i + 1) / ORDER.length) * 100}%`, background: "var(--accent)" }} />
      </div>

      <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{ASK[step][lang]}</h1>

      {step === "lang" && (
        <Grid>
          {(Object.keys(LANGUAGES) as LangCode[]).map(code => (
            <Option key={code} on={code === lang} onClick={() => (setLang(code), next())}>
              {LANGUAGES[code].label}
              <span className="block text-sm font-normal text-white/50">{LANGUAGES[code].english}</span>
            </Option>
          ))}
        </Grid>
      )}

      {step === "name" && (
        <form onSubmit={e => (e.preventDefault(), next())} className="flex flex-col gap-4">
          <label className="sr-only" htmlFor="name">Your name</label>
          <input
            id="name"
            autoFocus
            value={name}
            onChange={e => setName(e.target.value.slice(0, 40))}
            placeholder="Your name"
            className="h-16 rounded-2xl bg-white/5 px-5 text-2xl outline-none placeholder:text-white/30 focus:ring-2 focus:ring-[var(--accent)]"
          />
          <Primary disabled={!name.trim()}>Next</Primary>
        </form>
      )}

      {step === "age" && (
        <Grid>
          {AGES.map(a => (
            <Option key={a} on={a === age} onClick={() => (setAge(a), next())}>
              {AGE_LABEL[a]}
            </Option>
          ))}
        </Grid>
      )}

      {step === "why" && (
        <Grid>
          {WHYS.map(w => (
            <Option key={w} on={w === why} onClick={() => (setWhy(w), next())}>
              {WHY_LABEL[w]}
            </Option>
          ))}
        </Grid>
      )}

      {step === "weight" && (
        <form onSubmit={e => (e.preventDefault(), next())} className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="weight">Weight in kg</label>
            <input
              id="weight"
              autoFocus
              inputMode="numeric"
              value={weight}
              onChange={e => setWeight(e.target.value.replace(/\D/g, "").slice(0, 3))}
              placeholder="65"
              className="h-16 w-40 rounded-2xl bg-white/5 px-5 text-2xl tabular-nums outline-none placeholder:text-white/30 focus:ring-2 focus:ring-[var(--accent)]"
            />
            <span className="text-2xl text-white/60">kg</span>
          </div>
          <p className="text-white/50">Only used for a daily protein target. It stays on this device.</p>
          <Primary>{weight ? "Next" : "Skip"}</Primary>
        </form>
      )}

      {step === "check" && (
        <div className="flex flex-col gap-5">
          <p className="text-xl text-white/80">
            As many squats as you can in <b className="text-white">30 seconds</b>, with good form. Anna counts. Your plan starts from there.
          </p>
          <ul className="flex flex-col gap-1 text-white/55">
            <li>Laptop or phone sideways, about 2 m away</li>
            <li>Whole body in view, sound on</li>
            <li>Stop any time if something hurts</li>
          </ul>
          <Primary
            onClick={() => {
              saveProfile(profile());
              router.push(`/workout?test=1&ex=squat&lang=${lang}`);
            }}
          >
            Start the 30-second check
          </Primary>
          <button
            onClick={() => {
              const p = profile();
              saveProfile(p);
              setPlanFor(p);
            }}
            className="text-white/50 underline-offset-4 hover:underline"
          >
            Skip, just give me a plan
          </button>
        </div>
      )}

      {step !== "lang" && (
        <button onClick={back} className="self-start text-white/40 hover:text-white/70">
          ← Back
        </button>
      )}
    </main>
  );
}

function PlanStep({ saved, onDone, onRedo }: { saved: Profile; onDone: () => void; onRedo: () => void }) {
  const lang = saved.lang as LangCode;
  const suggested = useState(() => suggestPlan(saved))[0];
  const [exercise, setExercise] = useState<Exercise>(suggested.exercise);
  const [goal, setGoal] = useState(suggested.goal);
  const [days, setDays] = useState(suggested.days);
  const [editing, setEditing] = useState(false);
  const [line, setLine] = useState<PlanResponse | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ramp = basePlan({ exercise, goal, days, startedOn: "" });

  // Anna explains the suggested plan once, as soon as it's ready.
  useEffect(() => {
    const req: PlanRequest = { lang, name: saved.name, age: saved.age, why: saved.why, tested: saved.baseline.squat, plan: suggested };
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
    setChallenge(planToChallenge({ ...suggested, exercise, goal, days }, dayKey(new Date())));
    onDone();
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-7 p-6 pt-10 sm:p-8">
      <span className="text-xl font-bold">
        <span style={{ color: "var(--accent)" }}>⚡</span> OneMoreSet
      </span>
      <div className="flex flex-col gap-2">
        <p className="text-white/55">{saved.name ? `${saved.name}, here’s your plan` : "Here’s your plan"}</p>
        <h1 className="text-4xl font-bold leading-tight">
          {goal} {NAME[exercise]} a day
          <span className="block text-white/60">by day {days}</span>
        </h1>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
        {ramp.map((n, i) => (
          <div key={i} className="flex flex-col items-center gap-1 rounded-2xl bg-white/5 py-3">
            <span className="text-xs text-white/45">Day {i + 1}</span>
            <span className="text-lg font-bold tabular-nums" style={{ color: i === ramp.length - 1 ? "var(--accent)" : undefined }}>
              {n}
            </span>
          </div>
        ))}
      </div>

      {line && (
        <button
          onClick={() => audio.current && ((audio.current.currentTime = 0), audio.current.play())}
          className="flex items-start gap-3 rounded-2xl px-5 py-4 text-left text-lg leading-snug"
          style={{ background: "var(--accent-subtle)" }}
          aria-label="Play anna's message again"
        >
          <span aria-hidden className="mt-1 text-[var(--accent)]">▶</span>
          <span>“{line.text}”</span>
        </button>
      )}

      <ul className="flex flex-col gap-2 text-white/65">
        {suggested.reasons.map(r => (
          <li key={r}>· {r}</li>
        ))}
      </ul>

      {editing && (
        <div className="flex flex-col gap-4 rounded-3xl bg-white/5 p-5">
          <Row label="Exercise">
            {(["squat", "pushup"] as Exercise[]).map(e => (
              <Chip key={e} on={e === exercise} onClick={() => setExercise(e)}>{NAME[e]}</Chip>
            ))}
          </Row>
          <Row label="Daily goal">
            <Stepper value={goal} onChange={v => setGoal(Math.min(200, Math.max(10, v)))} step={5} />
          </Row>
          <Row label="Days">
            {[5, 7].map(d => (
              <Chip key={d} on={d === days} onClick={() => setDays(d)}>{d}</Chip>
            ))}
          </Row>
        </div>
      )}

      <div className="flex gap-3">
        {!editing && (
          <button onClick={() => setEditing(true)} className="h-14 rounded-2xl bg-white/10 px-5 font-semibold">
            Change it
          </button>
        )}
        <button onClick={accept} className="h-14 flex-1 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
          {editing ? "Save my plan" : "Sounds good"}
        </button>
      </div>
      <p className="text-sm text-white/40">
        A plan, not medical advice. Anna adjusts it as you go. <button onClick={onRedo} className="underline">Redo setup</button> ·{" "}
        <Link href="/" className="underline">Home</Link>
      </p>
    </main>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

function Option({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="min-h-16 rounded-2xl border-2 px-5 py-4 text-left text-xl font-semibold transition-colors"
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
      <span className="text-white/60">{label}</span>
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

function Stepper({ value, onChange, step }: { value: number; onChange: (v: number) => void; step: number }) {
  return (
    <span className="flex items-center gap-3">
      <button onClick={() => onChange(value - step)} aria-label="Less" className="h-11 w-11 rounded-full bg-white/10 text-xl">−</button>
      <span className="w-12 text-center text-xl font-bold tabular-nums">{value}</span>
      <button onClick={() => onChange(value + step)} aria-label="More" className="h-11 w-11 rounded-full bg-white/10 text-xl">+</button>
    </span>
  );
}
