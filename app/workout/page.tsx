"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { PoseCamera, type CameraStatus } from "@/components/oms/pose-camera";
import { SquatEngine } from "@/lib/pose/engines/squat";
import { PushupEngine } from "@/lib/pose/engines/pushup";
import { LM } from "@/lib/pose/landmarks";
import type { EngineEvent, FormFlag, Rep } from "@/lib/pose/engines/types";
import { AnimatedCounter } from "@/components/arc/animated-counter/animated-counter";
import { Gauge } from "@/components/arc/gauge/gauge";
import { CoachBrain } from "@/lib/coach/brain";
import { useCoachVoice } from "@/lib/coach/use-coach-voice";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { summarizeSet, workoutFormScore, type SetStats } from "@/lib/workout/stats";
import { fallbackDecision, type Decision, type DecideRequest } from "@/lib/workout/decide";

type Exercise = "squat" | "pushup";
type Phase = "setup" | "set" | "celebrate" | "rest" | "done";

const EXERCISES: Record<Exercise, { label: string; joints: number[] }> = {
  squat: { label: "Squats", joints: [LM.leftKnee, LM.rightKnee] },
  pushup: { label: "Push-ups", joints: [LM.leftElbow, LM.rightElbow] },
};
const FLAG_TEXT: Record<FormFlag, string> = {
  chest_up: "Chest up",
  go_lower: "Go a bit lower",
  back_straight: "Keep your back straight",
};
const REST_SECONDS = 30;
const CELEBRATE_MS = 2200;

export default function WorkoutPage() {
  // Setup choices
  const [exercise, setExercise] = useState<Exercise>("squat");
  const [lang, setLang] = useState<LangCode>("ta-IN");
  const [targetReps, setTargetReps] = useState(10);
  const [totalSets, setTotalSets] = useState(3);

  // Workout state
  const engine = useMemo(() => (exercise === "squat" ? new SquatEngine() : new PushupEngine()), [exercise]);
  const brain = useMemo(() => new CoachBrain({ targetReps }), [targetReps]);
  const voice = useCoachVoice(lang);
  const { say } = voice;
  const [phase, setPhase] = useState<Phase>("setup");
  const phaseRef = useRef<Phase>("setup");
  const [setNumber, setSetNumber] = useState(1);
  const [count, setCount] = useState(0);
  const [sets, setSets] = useState<SetStats[]>([]);
  const [decision, setDecision] = useState<Decision | null>(null);
  /** Prism's answer after the last planned set: offers a bonus set on the finish screen. */
  const [bonus, setBonus] = useState<Decision | "pending" | null>(null);
  const [restLeft, setRestLeft] = useState(REST_SECONDS);
  const [flag, setFlag] = useState<FormFlag | null>(null);
  const [inView, setInView] = useState(true);
  const [positioned, setPositioned] = useState(false);
  const [status, setStatus] = useState<CameraStatus>("loading");
  const [message, setMessage] = useState<string>();
  const reps = useRef<Rep[]>([]);
  const shallow = useRef(0);
  const flagTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const startSet = useCallback(
    (n: number) => {
      engine.reset();
      brain.newSet(targetReps);
      reps.current = [];
      shallow.current = 0;
      setCount(0);
      setPositioned(false);
      setDecision(null);
      setSetNumber(n);
      go("set");
      say([{ kind: "line", id: n === 1 ? "lets_go" : "get_ready", priority: 0 }]);
    },
    [engine, brain, targetReps, go, say],
  );

  const finishSet = useCallback(() => {
    const stats = summarizeSet(reps.current, targetReps, shallow.current);
    setSets(prev => [...prev, stats]);
    go("celebrate");
    // Ask Prism while the set summary shows, so the answer is ready on the next screen.
    const req: DecideRequest = { exercise, setNumber, totalSets, stats };
    const ask = fetch("/api/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) })
      .then(r => r.json() as Promise<Decision>)
      .catch(() => fallbackDecision(req));
    const isFinal = setNumber >= totalSets;
    setTimeout(async () => {
      if (isFinal) {
        // Planned workout done: celebrate first, then Prism decides whether to offer a bonus set.
        setBonus("pending");
        go("done");
        say([{ kind: "line", id: "workout_done", priority: 0 }]);
        const d = await ask;
        setBonus(d);
        if (d.safety >= 0.5) say([{ kind: "line", id: "safety_stop", priority: 0 }]);
        else if (d.push >= 0.4) say(CoachBrain.decisionLines(d.push, d.safety));
        return;
      }
      setRestLeft(REST_SECONDS);
      go("rest");
      const d = await ask;
      setDecision(d);
      say(CoachBrain.decisionLines(d.push, d.safety));
    }, CELEBRATE_MS);
  }, [exercise, setNumber, totalSets, targetReps, go, say]);

  const finishWorkout = useCallback(() => {
    setBonus(null);
    go("done");
    voice.stop();
    say([{ kind: "line", id: "workout_done", priority: 0 }]);
  }, [go, say, voice]);

  // Rest countdown. Between planned sets it starts the next set by itself; after the last set it waits for a choice.
  // The tick handler lives in a ref so the interval always sees the latest set number and decision.
  const onRestTick = useRef<(left: number) => void>(() => {});
  useEffect(() => {
    onRestTick.current = left => {
      if (left === 10) say([{ kind: "line", id: "ten_seconds", priority: 1 }]);
      if (left === 0 && setNumber < totalSets && !(decision && decision.safety >= 0.5)) startSet(setNumber + 1);
    };
  });
  useEffect(() => {
    if (phase !== "rest") return;
    let left = REST_SECONDS;
    const id = setInterval(() => {
      left = Math.max(0, left - 1);
      setRestLeft(left);
      onRestTick.current(left);
      if (left === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const onEvent = useCallback(
    (e: EngineEvent) => {
      if (phaseRef.current !== "set") return;
      say(brain.onEvent(e, performance.now()));
      if (e.type === "rep") {
        reps.current.push(e.rep);
        setCount(e.count);
        if (e.count >= targetReps) finishSet();
      }
      if (e.type === "visibility") setInView(e.visible);
      if (e.type === "position") setPositioned(e.ready);
      if (e.type === "form") {
        if (e.flag === "go_lower") shallow.current++;
        setFlag(e.flag);
        clearTimeout(flagTimer.current);
        flagTimer.current = setTimeout(() => setFlag(null), 2500);
      }
    },
    [brain, say, targetReps, finishSet],
  );

  const onStatus = useCallback((s: CameraStatus, m?: string) => {
    setStatus(s);
    setMessage(m);
  }, []);

  const last = sets[sets.length - 1];
  const totalReps = sets.reduce((s, x) => s + x.reps, 0);
  const isLastPlanned = setNumber >= totalSets;
  const stop = decision ? decision.safety >= 0.5 : false;

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-white">
      {phase !== "setup" && (
        <PoseCamera engine={engine} onEvent={onEvent} onStatus={onStatus} angleJoints={EXERCISES[exercise].joints} />
      )}

      {/* Top bar */}
      {phase !== "setup" && (
        <div className="pointer-events-none absolute left-6 top-6 flex items-center gap-3 rounded-full bg-black/60 px-4 py-2 backdrop-blur">
          <span className="text-lg font-semibold">⚡ OneMoreSet</span>
          <span className="text-sm text-white/70">
            {EXERCISES[exercise].label} · Set {setNumber}/{totalSets}
          </span>
          {voice.speaking && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--accent)" }} />}
        </div>
      )}

      {/* SETUP */}
      {phase === "setup" && (
        <div className="absolute inset-0 grid place-items-center overflow-auto p-8">
          <div className="flex w-full max-w-xl flex-col gap-7">
            <h1 className="text-4xl font-bold">
              <span style={{ color: "var(--accent)" }}>⚡</span> OneMoreSet
            </h1>
            <Choice label="Coach language">
              {(Object.keys(LANGUAGES) as LangCode[]).map(code => (
                <Pill key={code} on={code === lang} onClick={() => setLang(code)}>
                  {LANGUAGES[code].label}
                </Pill>
              ))}
            </Choice>
            <Choice label="Exercise">
              {(Object.keys(EXERCISES) as Exercise[]).map(ex => (
                <Pill key={ex} on={ex === exercise} onClick={() => setExercise(ex)}>
                  {EXERCISES[ex].label}
                </Pill>
              ))}
            </Choice>
            <Choice label="Reps per set">
              {[2, 5, 10, 15].map(n => (
                <Pill key={n} on={n === targetReps} onClick={() => setTargetReps(n)}>
                  {n}
                </Pill>
              ))}
            </Choice>
            <Choice label="Sets">
              {[1, 2, 3].map(n => (
                <Pill key={n} on={n === totalSets} onClick={() => setTotalSets(n)}>
                  {n}
                </Pill>
              ))}
            </Choice>
            <button
              onClick={() => {
                voice.unlock();
                setSets([]);
                startSet(1);
              }}
              className="mt-2 rounded-full px-10 py-4 text-xl font-semibold text-black"
              style={{ background: "var(--accent)" }}
            >
              Start workout
            </button>
            <p className="text-sm text-white/50">
              Turn your phone or laptop sideways, stand 2–3 m back so your whole body is in view. Sound on.
            </p>
          </div>
        </div>
      )}

      {/* LIVE SET */}
      {phase === "set" && (
        <>
          <div className="pointer-events-none absolute right-8 top-1/2 flex -translate-y-1/2 items-baseline gap-2 text-[clamp(64px,14vw,200px)] font-bold leading-none tabular-nums">
            <span className="inherit-type" style={{ color: "var(--accent)" }}>
              <AnimatedCounter value={count} />
            </span>
            <span className="text-[0.55em] text-white/90">/ {targetReps}</span>
          </div>
          {flag && (
            <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 rounded-full border-2 border-[var(--accent)] bg-black/70 px-5 py-2 text-xl font-semibold">
              ⚠️ {FLAG_TEXT[flag]}
            </div>
          )}
          {status === "running" && !inView && (
            <div className="pointer-events-none absolute inset-x-0 bottom-10 text-center text-2xl font-semibold">
              Step back so I can see your whole body
            </div>
          )}
          {status === "running" && inView && exercise === "pushup" && !positioned && (
            <div className="pointer-events-none absolute inset-x-0 bottom-10 text-center text-2xl font-semibold">
              Get into push-up position, side-on to the camera
            </div>
          )}
          <button
            onClick={finishSet}
            className="absolute bottom-6 right-6 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur hover:bg-white/20"
          >
            End set
          </button>
        </>
      )}

      {/* SET COMPLETE */}
      {phase === "celebrate" && last && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-24 w-24 place-items-center rounded-full border-4 text-5xl" style={{ borderColor: "var(--accent)" }}>
              ✓
            </div>
            <p className="text-6xl font-bold">
              <span style={{ color: "var(--accent)" }}>{last.reps}</span> reps
            </p>
            <p className="text-2xl font-semibold">
              {setNumber >= totalSets ? "Last set done!" : `Set ${setNumber} complete!`}
            </p>
            <p className="text-lg text-white/70">Form score {last.formScore} / 100</p>
          </div>
        </div>
      )}

      {/* REST + PRISM DECISION */}
      {phase === "rest" && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-8 backdrop-blur-md">
          <div className="grid w-full max-w-4xl items-center gap-10 md:grid-cols-2">
            <div className="oms-big-gauge flex flex-col items-center gap-3 text-center">
              {decision ? (
                <Gauge
                  value={Math.round((stop ? 0 : decision.push) * 100)}
                  label={stop ? "Let's stop here" : decision.push >= 0.7 ? "You've got one more set 💪" : decision.push >= 0.4 ? "One more? Your call" : "Enough for today"}
                  detail={`Sarvam Prism · ${decision.source === "prism" ? `${decision.ms} ms` : "offline estimate"}`}
                  thresholds={[
                    { from: 0, tone: "danger", label: "Rest" },
                    { from: 40, tone: "warning", label: "Maybe" },
                    { from: 70, tone: "accent", label: "Go for it" },
                  ]}
                />
              ) : (
                <p className="text-lg text-white/60">Anna is checking your set…</p>
              )}
            </div>
            <div className="flex flex-col items-center gap-5 text-center">
              <p className="text-lg text-white/60">Rest</p>
              <p className="inherit-type text-8xl font-bold tabular-nums" style={{ color: "var(--accent)" }}>
                <AnimatedCounter value={restLeft} />
              </p>
              {last && (
                <p className="text-white/60">
                  Set {setNumber}: {last.reps} reps · form {last.formScore}
                </p>
              )}
              <div className="flex w-full max-w-xs flex-col gap-3">
                {!stop && (
                  <button
                    onClick={() => startSet(setNumber + 1)}
                    className="rounded-full px-8 py-4 text-lg font-semibold text-black"
                    style={{ background: "var(--accent)" }}
                  >
                    {isLastPlanned ? "▶ One more set" : `▶ Start set ${setNumber + 1}`}
                  </button>
                )}
                <button onClick={finishWorkout} className="rounded-full border border-white/25 px-8 py-4 text-lg font-semibold">
                  Done for today
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WORKOUT COMPLETE */}
      {phase === "done" && (
        <div className="absolute inset-0 grid place-items-center overflow-auto bg-black/85 p-8 backdrop-blur-md">
          <Confetti />
          <div className="relative flex flex-col items-center gap-4 text-center">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-3xl font-semibold"
            >
              Workout complete! 🎉
            </motion.p>
            <motion.p
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.25 }}
              className="text-[160px] font-bold leading-none tabular-nums"
              style={{ color: "var(--accent)" }}
            >
              {totalReps}
            </motion.p>
            <p className="text-xl">
              {EXERCISES[exercise].label.toLowerCase()} · {sets.length} {sets.length === 1 ? "set" : "sets"} · form {workoutFormScore(sets)}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {sets.map((x, i) => (
                <span key={i} className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/80">
                  Set {i + 1}: {x.reps} · form {x.formScore}
                  {i >= totalSets && " · bonus 🔥"}
                </span>
              ))}
            </div>

            {/* Prism bonus offer */}
            {bonus === "pending" && <p className="mt-4 text-white/50">Anna is checking if you&apos;ve got one more…</p>}
            {bonus && bonus !== "pending" && bonus.safety < 0.5 && bonus.push >= 0.4 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 flex items-center gap-6 rounded-3xl border border-[var(--accent)]/40 bg-white/5 p-5 text-left"
              >
                <div className="text-5xl font-bold tabular-nums" style={{ color: "var(--accent)" }}>
                  {Math.round(bonus.push * 100)}%
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-lg font-semibold">
                    {bonus.push >= 0.7 ? "You've still got one more set in you 💪" : "One more set? Your call."}
                  </p>
                  <p className="text-xs text-white/50">
                    Sarvam Prism · {bonus.source === "prism" ? `${bonus.ms} ms` : "offline estimate"}
                  </p>
                  <button
                    onClick={() => startSet(setNumber + 1)}
                    className="self-start rounded-full px-6 py-2 font-semibold text-black"
                    style={{ background: "var(--accent)" }}
                  >
                    ▶ One more set
                  </button>
                </div>
              </motion.div>
            )}
            {bonus && bonus !== "pending" && (bonus.safety >= 0.5 || bonus.push < 0.4) && (
              <p className="mt-4 text-white/60">
                {bonus.safety >= 0.5 ? "Let's stop here and rest. Take care." : "That's enough for today. Rest well!"}
              </p>
            )}

            <button
              onClick={() => go("setup")}
              className="mt-4 rounded-full border border-white/25 px-10 py-4 text-lg font-semibold"
            >
              New workout
            </button>
          </div>
        </div>
      )}

      {/* Camera problems */}
      {phase === "set" && status !== "running" && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-8 text-center">
          <div>
            <p className="text-2xl font-semibold">
              {status === "loading" && "Starting camera…"}
              {status === "denied" && "Camera access is blocked"}
              {status === "error" && "Something went wrong"}
            </p>
            {message && <p className="mt-2 text-white/60">{message}</p>}
          </div>
        </div>
      )}
    </main>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium uppercase tracking-wide text-white/50">{label}</p>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border-2 px-6 py-3 text-lg font-semibold transition-colors"
      style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .15)", background: on ? "var(--accent-subtle)" : "transparent" }}
    >
      {children}
    </button>
  );
}

/** A short saffron and white burst for the finish screen. */
function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2 + ((i * 7) % 5) * 0.1;
        const d = 180 + ((i * 53) % 220);
        return { x: Math.cos(a) * d, y: Math.sin(a) * d - 80, r: (i * 47) % 360, c: i % 3 ? "var(--accent)" : "#fff", s: 6 + (i % 4) * 2 };
      }),
    [],
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-sm"
          style={{ width: b.s, height: b.s * 0.5, background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 260], opacity: [1, 1, 0], rotate: b.r + 360 }}
          transition={{ duration: 1.8, ease: "easeOut", delay: 0.2 }}
        />
      ))}
    </div>
  );
}
