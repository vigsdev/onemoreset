"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { PoseCamera, type CameraStatus } from "@/components/oms/pose-camera";
import { SquatEngine } from "@/lib/pose/engines/squat";
import type { EngineEvent, FormFlag } from "@/lib/pose/engines/types";
import { AnimatedCounter } from "@/components/arc/animated-counter/animated-counter";
import { CoachBrain } from "@/lib/coach/brain";
import { useCoachVoice } from "@/lib/coach/use-coach-voice";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";

const TARGET = 10;
const FLAG_TEXT: Record<FormFlag, string> = {
  chest_up: "Chest up",
  go_lower: "Go a bit lower",
  back_straight: "Keep your back straight",
};

/** Day 1 test bench: camera + skeleton + squat counter. */
export default function PoseDevPage() {
  const engine = useMemo(() => new SquatEngine(), []);
  const brain = useMemo(() => new CoachBrain({ targetReps: TARGET }), []);
  const [lang, setLang] = useState<LangCode>("ta-IN");
  const [started, setStarted] = useState(false);
  const voice = useCoachVoice(lang);
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState<CameraStatus>("loading");
  const [message, setMessage] = useState<string>();
  const [flag, setFlag] = useState<FormFlag | null>(null);
  const [inView, setInView] = useState(true);
  const flagTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const { say } = voice;
  const onEvent = useCallback((e: EngineEvent) => {
    say(brain.onEvent(e, performance.now()));
    if (e.type === "rep") setCount(e.count);
    if (e.type === "visibility") setInView(e.visible);
    if (e.type === "form") {
      setFlag(e.flag);
      clearTimeout(flagTimer.current);
      flagTimer.current = setTimeout(() => setFlag(null), 2500);
    }
  }, [brain, say]);

  const onStatus = useCallback((s: CameraStatus, m?: string) => {
    setStatus(s);
    setMessage(m);
  }, []);

  return (
    <main className="fixed inset-0 bg-black text-white">
      {started && <PoseCamera engine={engine} onEvent={onEvent} onStatus={onStatus} />}

      {!started && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black p-8 text-center">
          <div className="flex flex-col items-center gap-6">
            <p className="text-2xl font-semibold">Coach language</p>
            <div className="flex gap-3">
              {(Object.keys(LANGUAGES) as LangCode[]).map(code => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className="rounded-full border-2 px-6 py-3 text-xl font-semibold"
                  style={{ borderColor: code === lang ? "var(--accent)" : "rgb(255 255 255 / .15)" }}
                >
                  {LANGUAGES[code].label}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                voice.unlock();
                setStarted(true);
                say([{ kind: "line", id: "lets_go", priority: 0 }]);
              }}
              className="rounded-full px-10 py-4 text-xl font-semibold text-black"
              style={{ background: "var(--accent)" }}
            >
              Start
            </button>
            <p className="max-w-sm text-sm text-white/50">Stand 2–3 m back so your whole body is in view. Sound on.</p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute left-6 top-6 flex items-center gap-3 rounded-full bg-black/60 px-4 py-2 backdrop-blur">
        <span className="text-lg font-semibold">⚡ OneMoreSet</span>
        <span className="text-sm text-white/60">Squat · dev</span>
        {voice.speaking && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--accent)" }} />}
      </div>

      <div className="pointer-events-none absolute right-8 top-1/2 flex -translate-y-1/2 items-baseline gap-2 text-[clamp(64px,14vw,200px)] font-bold leading-none tabular-nums">
        <span className="inherit-type" style={{ color: "var(--accent)" }}>
          <AnimatedCounter value={count} />
        </span>
        <span className="text-[0.55em] text-white/90">/ {TARGET}</span>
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

      {started && status !== "running" && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-8 text-center">
          <div>
            <p className="text-2xl font-semibold">
              {status === "loading" && "Starting camera and loading the pose model…"}
              {status === "denied" && "Camera access is blocked"}
              {status === "error" && "Something went wrong"}
            </p>
            {message && <p className="mt-2 text-white/60">{message}</p>}
          </div>
        </div>
      )}

      <button
        onClick={() => {
          engine.reset();
          brain.newSet();
          voice.stop();
          setCount(0);
        }}
        className="absolute bottom-6 right-6 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur hover:bg-white/20"
      >
        Reset
      </button>
    </main>
  );
}
