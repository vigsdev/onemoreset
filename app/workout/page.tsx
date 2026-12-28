"use client";

import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { MicIcon } from "@/components/oms/icons";
import { Logo } from "@/components/oms/logo";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { PoseCamera, type CameraStatus } from "@/components/oms/pose-camera";
import { SquatEngine } from "@/lib/pose/engines/squat";
import { PushupEngine } from "@/lib/pose/engines/pushup";
import { ChairEngine } from "@/lib/pose/engines/chair";
import { JacksEngine } from "@/lib/pose/engines/jacks";
import { EX, isExercise, type Exercise } from "@/lib/exercises";
import { LM } from "@/lib/pose/landmarks";
import type { EngineEvent, FormFlag, Rep } from "@/lib/pose/engines/types";
import { AnimatedCounter } from "@/components/arc/animated-counter/animated-counter";
import { Gauge } from "@/components/arc/gauge/gauge";
import { CoachBrain } from "@/lib/coach/brain";
import { useCoachVoice } from "@/lib/coach/use-coach-voice";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";
import { ui, type UiKey } from "@/lib/i18n/ui";
import { summarizeSet, workoutFormScore, type SetStats } from "@/lib/workout/stats";
import { fallbackDecision, type Decision, type DecideRequest } from "@/lib/workout/decide";
import type { Intent, ReplyResult } from "@/lib/workout/reply";
import { useVoiceReply, type ListenState } from "@/lib/coach/use-voice-reply";
import { challengeDay, streak, summary, todayTarget } from "@/lib/progress/plan";
import { loadProgress, saveBaseline, saveWorkout, setPromise } from "@/lib/progress/store";
import { todaySession, type Block } from "@/lib/progress/session";
import { blockHref } from "@/components/oms/session";
import { MealLog } from "@/components/oms/meal-log";
import type { GreetRequest, GreetResponse } from "@/app/api/greet/route";

const SKELETON_KEY = "oms.skeleton";
/** Big text at the bottom of the camera view, readable from 2–3 m away over the picture. */
const CAPTION = "rounded-3xl bg-black/70 px-6 py-3 text-center text-[clamp(26px,4.2vw,48px)] font-bold leading-tight backdrop-blur";
/** The smaller line under a caption (a hint, or what the coach understood). */
const CAPTION_SUB = "text-[clamp(16px,2.2vw,24px)] font-semibold text-white/70";
type Phase = "setup" | "set" | "celebrate" | "rest" | "done";

const EXERCISES: Record<Exercise, { label: UiKey; joints: number[]; engine: () => SquatEngine | PushupEngine | ChairEngine | JacksEngine }> = {
  squat: { label: "ex_squat", joints: [LM.leftKnee, LM.rightKnee], engine: () => new SquatEngine() },
  pushup: { label: "ex_pushup", joints: [LM.leftElbow, LM.rightElbow], engine: () => new PushupEngine() },
  chair: { label: "ex_chair", joints: [LM.leftKnee, LM.rightKnee], engine: () => new ChairEngine() },
  jack: { label: "ex_jack", joints: [LM.leftShoulder, LM.rightShoulder], engine: () => new JacksEngine() },
};
const FLAG_TEXT: Record<FormFlag, UiKey> = {
  chest_up: "flag_chest_up",
  go_lower: "flag_go_lower",
  back_straight: "flag_back_straight",
  arms_up: "flag_arms_up",
  sit_down: "flag_sit_down",
};
const REST_SECONDS = 30;
const REPLY_HINT: Record<LangCode, string> = {
  "ta-IN": "“ஆமா அண்ணா” or “போதும்”",
  "hi-IN": "“हाँ भैया” or “बस”",
  "te-IN": "“ఇంకోటి అన్నా” or “చాలు”",
  "kn-IN": "“ಇನ್ನೊಂದು ಅಣ್ಣ” or “ಸಾಕು”",
  "ml-IN": "“ഒന്നൂടെ ചേട്ടാ” or “മതി”",
  "bn-IN": "“আরেকটা দাদা” or “ব্যস”",
  "mr-IN": "“अजून एक दादा” or “बस”",
  "gu-IN": "“હજી એક ભાઈ” or “બસ”",
  "pa-IN": "“ਇੱਕ ਹੋਰ ਵੀਰ ਜੀ” or “ਬੱਸ”",
  "od-IN": "“ଆଉ ଗୋଟେ ଭାଇନା” or “ବାସ୍”",
  "en-IN": "“One more” or “I'm done”",
};
const TOMORROW_HINT: Record<LangCode, string> = {
  "ta-IN": "“கண்டிப்பா வருவேன்” or “பாக்கலாம்”",
  "hi-IN": "“हाँ, ज़रूर” or “देखते हैं”",
  "te-IN": "“తప్పకుండా వస్తాను” or “చూద్దాం”",
  "kn-IN": "“ಖಂಡಿತ ಬರ್ತೀನಿ” or “ನೋಡೋಣ”",
  "ml-IN": "“ഉറപ്പായും വരാം” or “നോക്കാം”",
  "bn-IN": "“অবশ্যই আসব” or “দেখি”",
  "mr-IN": "“नक्की येईन” or “बघू”",
  "gu-IN": "“ચોક્કસ આવીશ” or “જોઈએ”",
  "pa-IN": "“ਜ਼ਰੂਰ ਆਵਾਂਗਾ” or “ਦੇਖਦੇ ਹਾਂ”",
  "od-IN": "“ନିଶ୍ଚୟ ଆସିବି” or “ଦେଖିବା”",
  "en-IN": "“Yes” or “Maybe”",
};
const INTENT_LABEL: Record<Intent, UiKey> = {
  yes: "intent_yes",
  no: "intent_no",
  more: "intent_more",
  done: "intent_done",
  tired: "intent_tired",
  pain: "intent_pain",
  repeat: "intent_repeat",
  unclear: "intent_unclear",
};
const CELEBRATE_MS = 2200;
/** The setup's fitness check: as many reps as you can in this many seconds. */
const TEST_SECONDS = 30;

export default function Page() {
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-black" />}>
      <Keyed />
    </Suspense>
  );
}

/** A fresh workout for each link, so moving to the next exercise starts the camera and counter clean. */
function Keyed() {
  const params = useSearchParams();
  return <WorkoutPage key={params.toString()} />;
}

const num = (v: string | null, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

/** Asks the 105B + Bulbul route for a personal line. Null if it fails, so callers fall back to fixed lines. */
async function personalLine(req: GreetRequest): Promise<GreetResponse | null> {
  try {
    const r = await fetch("/api/greet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
    return r.ok ? ((await r.json()) as GreetResponse) : null;
  } catch {
    return null;
  }
}

function WorkoutPage() {
  // Setup choices: defaults can come from the home screen's plan (?ex=squat&sets=3&reps=10&lang=ta-IN).
  const params = useSearchParams();
  const router = useRouter();
  // ?test=1: the 30-second check from setup. One open-ended set, then back to setup with the count.
  const test = params.get("test") === "1";
  // ?session=1: one block of today's session. When it ends, the next block is offered instead of the wrap-up.
  const inSession = params.get("session") === "1";
  // ?go=1: start straight away with the numbers in the link (from the plan, or "try 5 squats" on the welcome).
  const autoGo = params.get("go") === "1";
  // ?first=1: the welcome's first try, before any setup. The finish screen offers to make a plan.
  const first = params.get("first") === "1";
  const [nextUp, setNextUp] = useState<Block | null>(null);
  const [exercise, setExercise] = useState<Exercise>(() => {
    const ex = params.get("ex");
    return isExercise(ex) ? ex : "squat";
  });
  const [lang, setLang] = useState<LangCode>(() => {
    const l = params.get("lang");
    return l && l in LANGUAGES ? (l as LangCode) : "ta-IN";
  });
  const [targetReps, setTargetReps] = useState(() => (test ? 99 : num(params.get("reps"), 1, 30, 10)));
  const [totalSets, setTotalSets] = useState(() => (test ? 1 : num(params.get("sets"), 1, 6, 3)));
  const [testLeft, setTestLeft] = useState(TEST_SECONDS);
  /** In a session, the plan's main exercise (for goal facts); otherwise this workout's exercise. */
  const mainExercise = useCallback(() => (inSession ? (loadProgress().challenge?.exercise ?? exercise) : exercise), [inSession, exercise]);
  /** Today's session and this block's place in it, for anna's lines. Read when needed: progress changes as blocks finish. */
  const sessionNow = useCallback(() => {
    if (!inSession) return undefined;
    const today = todaySession(loadProgress(), new Date());
    const index = today?.blocks.findIndex(b => b.exercise === exercise) ?? -1;
    return today && index >= 0 ? { blocks: today.blocks, index } : undefined;
  }, [inSession, exercise]);
  const t = ui(lang);

  // Workout state
  const engine = useMemo(() => EXERCISES[exercise].engine(), [exercise]);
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
  const reps = useRef<Rep[]>([]);
  const shallow = useRef(0);
  // Voice replies to "one more set?"
  const mic = useVoiceReply();
  const [heard, setHeard] = useState<ReplyResult | null>(null);
  const [hold, setHold] = useState(false);
  /** The anna asked "See you tomorrow. Same time?" and is waiting for the answer. */
  const [askTomorrow, setAskTomorrow] = useState(false);
  /** The meal question after the workout: ask → anna speaking → sheet open → closed. */
  const mealAsked = useRef(false);
  const [mealStep, setMealStep] = useState<"none" | "ask" | "asking" | "speaking" | "open" | "closed">("none");
  const lastReq = useRef<DecideRequest | null>(null);
  const askedFor = useRef("");
  const tries = useRef(0);
  const micBusy = useRef(false);
  const flagTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // "Anna remembers you"
  const workoutAt = useRef("");
  const setsRef = useRef<SetStats[]>([]);
  const greeting = useRef<GreetResponse | null>(null);

  // Skeleton view: null until toggled, then the device's saved choice (read only once the camera shows).
  const [skeleton, setSkeleton] = useState<boolean | null>(null);
  const showSkeleton = skeleton ?? (typeof window === "undefined" || localStorage.getItem(SKELETON_KEY) !== "0");

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  // Write the personal greeting while the user is on the setup screen, so it plays the moment they start.
  useEffect(() => {
    if (phase !== "setup" || test) return;
    greeting.current = null;
    let live = true;
    const id = setTimeout(async () => {
      const g = await personalLine({ lang, moment: "start", summary: summary(loadProgress(), new Date(), mainExercise()), exercise, session: sessionNow() });
      if (live) greeting.current = g;
    }, 600);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [phase, lang, exercise, test, mainExercise, sessionNow]);

  /** Saves this workout (all sets so far) to the device. Called again if a bonus set is added. */
  const save = useCallback(() => {
    const all = setsRef.current;
    const total = all.reduce((n, x) => n + x.reps, 0);
    if (!workoutAt.current || total === 0) return;
    saveWorkout({
      at: workoutAt.current,
      exercise,
      lang,
      sets: all.map(x => ({ reps: x.reps, formScore: x.formScore })),
      totalReps: total,
      formScore: workoutFormScore(all),
      bonusSets: Math.max(0, all.length - totalSets),
    });
  }, [exercise, lang, totalSets]);

  /** End of the workout: a personal wrap-up from 105B + Bulbul, then "See you tomorrow. Same time?" and listen. */
  const wrapUp = useCallback(async () => {
    const all = setsRef.current;
    const total = all.reduce((n, x) => n + x.reps, 0);
    const line =
      total > 0
        ? await personalLine({
            lang,
            moment: "finish",
            summary: summary(loadProgress(), new Date(), mainExercise()),
            exercise,
            session: sessionNow(),
            workout: { totalReps: total, sets: all.length, formScore: workoutFormScore(all), bonusSets: Math.max(0, all.length - totalSets) },
          })
        : null;
    if (phaseRef.current !== "done") return;
    say([
      ...(line ? [{ kind: "custom" as const, url: line.audio, priority: 0 as const }] : []),
      { kind: "line", id: "see_you_tomorrow", priority: 0 },
    ]);
    tries.current = 0;
    setAskTomorrow(true);
  }, [lang, exercise, totalSets, say, mainExercise, sessionNow]);

  const startSet = useCallback(
    (n: number) => {
      engine.reset();
      brain.newSet(targetReps);
      reps.current = [];
      shallow.current = 0;
      setCount(0);
      setPositioned(false);
      setDecision(null);
      setHeard(null);
      setHold(false);
      setAskTomorrow(false);
      setSetNumber(n);
      go("set");
      const g = n === 1 ? greeting.current : null;
      greeting.current = null;
      say([
        g
          ? { kind: "custom", url: g.audio, priority: 0 }
          : { kind: "line", id: test ? "test_intro" : n === 1 ? "lets_go" : "get_ready", priority: 0 },
      ]);
    },
    [engine, brain, targetReps, go, say, test],
  );

  const finishSet = useCallback(() => {
    const stats = summarizeSet(reps.current, targetReps, shallow.current);
    setsRef.current = [...setsRef.current, stats];
    setSets(setsRef.current);
    go("celebrate");
    // Ask Prism while the set summary shows, so the answer is ready on the next screen.
    const req: DecideRequest = { exercise, setNumber, totalSets, stats };
    lastReq.current = req;
    const ask = fetch("/api/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) })
      .then(r => r.json() as Promise<Decision>)
      .catch(() => fallbackDecision(req));
    const isFinal = setNumber >= totalSets;
    setTimeout(async () => {
      if (isFinal) {
        // Planned workout done: celebrate first, then Prism decides whether to offer a bonus set.
        save();
        // Mid-session: no celebration, bonus set or "see you tomorrow" yet. Anna names the next exercise.
        const next = inSession ? (todaySession(loadProgress(), new Date())?.next ?? null) : null;
        go("done");
        if (next) {
          say([{ kind: "line", id: `next_${next.exercise}`, priority: 0 }]);
          return setNextUp(next);
        }
        say([{ kind: "line", id: "workout_done", priority: 0 }]);
        setBonus("pending");
        const d = await ask;
        setBonus(d);
        if (d.safety >= 0.5) say([{ kind: "line", id: "safety_stop", priority: 0 }]);
        else if (d.push >= 0.4) say(CoachBrain.decisionLines(d.push, d.safety));
        else void wrapUp();
        return;
      }
      setRestLeft(REST_SECONDS);
      go("rest");
      const d = await ask;
      setDecision(d);
      say(CoachBrain.decisionLines(d.push, d.safety));
    }, CELEBRATE_MS);
  }, [exercise, setNumber, totalSets, targetReps, go, say, save, wrapUp, inSession]);

  const finishWorkout = useCallback(
    (how: "normal" | "pain" = "normal") => {
      setBonus(null);
      go("done");
      voice.stop();
      save();
      if (how === "pain") return say([{ kind: "line", id: "safety_stop", priority: 0 }]);
      say([{ kind: "line", id: "workout_done", priority: 0 }]);
      void wrapUp();
    },
    [go, say, voice, save, wrapUp],
  );

  // Listen for a spoken answer, send it to Saaras + Prism, then act on what they meant.
  const listenAndAct = async () => {
    const question = askTomorrow ? "tomorrow" : "one_more";
    const blob = await mic.listen();
    if (!blob) return;
    const form = new FormData();
    form.append("audio", blob, blob.type.includes("mp4") ? "reply.mp4" : "reply.webm");
    form.append("lang", lang);
    form.append("context", JSON.stringify(lastReq.current ?? {}));
    form.append("question", question);
    let r: ReplyResult;
    try {
      const res = await fetch("/api/reply", { method: "POST", body: form });
      if (!res.ok) throw new Error(String(res.status));
      r = (await res.json()) as ReplyResult;
    } catch {
      mic.done();
      return;
    }
    mic.done();
    setHeard(r);
    const where = phaseRef.current;
    const current = where === "rest" ? decision : bonus && bonus !== "pending" ? bonus : null;
    const askAgain = () => {
      if (++tries.current < 3) askedFor.current = ""; // auto-listen again once the anna stops talking
    };
    if (question === "tomorrow") {
      switch (r.intent) {
        case "yes": {
          const next = new Date(Date.now() + 24 * 60 * 60 * 1000);
          setPromise({ at: next.toISOString(), exercise, lang });
          say([{ kind: "line", id: "see_you_yes", priority: 0 }]);
          setAskTomorrow(false);
          setMealStep("ask");
          break;
        }
        case "no":
          say([{ kind: "line", id: "see_you_no", priority: 0 }]);
          setAskTomorrow(false);
          setMealStep("ask");
          break;
        case "pain":
          say([{ kind: "line", id: "safety_stop", priority: 0 }]);
          setAskTomorrow(false);
          break;
        case "repeat":
          say([{ kind: "line", id: "see_you_tomorrow", priority: 0 }]);
          askAgain();
          break;
        default:
          say([{ kind: "line", id: "didnt_catch", priority: 0 }]);
          askAgain();
      }
      // Three misses: stop asking about tomorrow and move on to the meal question.
      if (tries.current >= 3) {
        setAskTomorrow(false);
        setMealStep("ask");
      }
      return;
    }
    switch (r.intent) {
      case "more":
        startSet(setNumber + 1);
        break;
      case "done":
        if (where === "rest") finishWorkout();
        else {
          setBonus(null);
          void wrapUp();
        }
        break;
      case "pain":
        finishWorkout("pain");
        break;
      case "tired":
        setHold(true);
        if (where === "rest") setDecision(r.decision);
        else setBonus(r.decision);
        say([{ kind: "line", id: "tired_ok", priority: 0 }]);
        break;
      case "repeat":
        if (current) say(CoachBrain.decisionLines(current.push, current.safety));
        askAgain();
        break;
      default:
        say([{ kind: "line", id: "didnt_catch", priority: 0 }]);
        askAgain();
    }
  };
  // After "see you tomorrow": anna asks what they ate, and the meal sheet opens listening once she's done.
  useEffect(() => {
    if (mealStep !== "ask" || voice.speaking) return;
    if (!mealAsked.current) say([{ kind: "line", id: "meal_after", priority: 0 }]); // once, even in StrictMode's double run
    mealAsked.current = true;
    const id = setTimeout(() => setMealStep("asking"), 0);
    return () => clearTimeout(id);
  }, [mealStep, voice.speaking, say]);
  if (mealStep === "asking" && voice.speaking) setMealStep("speaking");
  if (mealStep === "speaking" && !voice.speaking) setMealStep("open");

  const listenRef = useRef(listenAndAct);
  useEffect(() => {
    listenRef.current = listenAndAct;
    micBusy.current = mic.state !== "idle";
  });

  // Once the anna has asked "one more set?" and stopped talking, listen hands-free for the answer.
  const offerOpen =
    (phase === "rest" && !!decision && decision.safety < 0.5) ||
    (phase === "done" && !!bonus && bonus !== "pending" && bonus.safety < 0.5 && bonus.push >= 0.4);
  const tomorrowOpen = phase === "done" && askTomorrow;
  const listenOpen = offerOpen || tomorrowOpen;
  useEffect(() => {
    if (!listenOpen || voice.speaking || mic.state !== "idle") return;
    const key = tomorrowOpen ? "tomorrow" : `${phase}-${setNumber}`;
    if (askedFor.current === key) return;
    // Mark it asked only when listening starts: if the anna speaks again within the delay, this effect reruns and retries.
    const id = setTimeout(() => {
      askedFor.current = key;
      void listenRef.current();
    }, 400);
    return () => clearTimeout(id);
  }, [listenOpen, tomorrowOpen, voice.speaking, mic.state, phase, setNumber]);

  // Rest countdown. Between planned sets it starts the next set by itself; after the last set it waits for a choice.
  // The tick handler lives in a ref so the interval always sees the latest set number and decision.
  const onRestTick = useRef<(left: number) => void>(() => {});
  useEffect(() => {
    onRestTick.current = left => {
      if (left === 10) say([{ kind: "line", id: "ten_seconds", priority: 1 }]);
      if (left === 0 && setNumber < totalSets && !hold && !(decision && decision.safety >= 0.5)) startSet(setNumber + 1);
    };
  });
  useEffect(() => {
    if (phase !== "rest") return;
    let left = REST_SECONDS;
    const id = setInterval(() => {
      if (micBusy.current) return; // hold the countdown while the user is answering
      left = Math.max(0, left - 1);
      setRestLeft(left);
      onRestTick.current(left);
      if (left === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  /** End of the 30-second check: save it as a workout and as the baseline, then show the plan. */
  const finishTest = useCallback(() => {
    if (phaseRef.current !== "set") return;
    const stats = summarizeSet(reps.current, reps.current.length || 1, shallow.current);
    setsRef.current = [stats];
    setSets([stats]);
    go("done");
    save();
    saveBaseline(exercise, reps.current.length);
    say([{ kind: "line", id: "test_done", priority: 0 }]);
    // After "Time's up… let me make your plan": a first visit goes on to tell anna about themselves.
    setTimeout(() => router.push(first ? `/setup?lang=${lang}&from=try` : "/setup?step=plan"), 4500);
  }, [exercise, go, save, say, router, first, lang]);

  // The check's clock starts once anna has finished explaining it and the camera sees the whole body.
  // It pauses if they step out of view, and ends the set at zero.
  const [clockStarted, setClockStarted] = useState(false);
  const canStart = test && phase === "set" && status === "running" && inView && !voice.speaking;
  if (canStart && !clockStarted) {
    setClockStarted(true);
    say([{ kind: "line", id: "test_go", priority: 0 }]);
  }
  const clockOn = clockStarted && phase === "set" && inView;
  const tenSaid = useRef(false);
  useEffect(() => {
    if (test && clockOn && testLeft === 10 && !tenSaid.current) {
      tenSaid.current = true;
      say([{ kind: "line", id: "ten_seconds", priority: 1, cut: true }]);
    }
  }, [test, clockOn, testLeft, say]);
  useEffect(() => {
    if (!clockOn) return;
    const id = setInterval(() => {
      setTestLeft(left => {
        if (left <= 1) {
          clearInterval(id);
          setTimeout(finishTest, 0);
          return 0;
        }
        return left - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [clockOn, finishTest]);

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

  // Dev only: press R during a set to simulate a rep, to test the flow without a camera.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || phase !== "set") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "r" && e.key !== "R") return;
      const rep: Rep = { t: performance.now(), durationMs: 1500, minAngle: 92, flags: [], quality: 88 };
      onEvent({ type: "rep", count: reps.current.length + 1, rep });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onEvent]);

  const onStatus = useCallback((s: CameraStatus) => setStatus(s), []);

  const begin = () => {
    voice.unlock();
    void mic.prepare();
    askedFor.current = "";
    tries.current = 0;
    setAskTomorrow(false);
    setHeard(null);
    setSets([]);
    setsRef.current = [];
    workoutAt.current = new Date().toISOString();
    startSet(1);
  };
  // ?go=1 skips the choices: the tap that brought them here counts for sound and camera.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoGo || autoStarted.current) return;
    autoStarted.current = true;
    begin();
  });

  /** For the finish screen: the streak with today counted, and tomorrow's target if there is a plan. */
  const after = useMemo(() => {
    if (phase !== "done") return null;
    const p = loadProgress();
    const now = new Date();
    const c = p.challenge;
    const tomorrow = c && challengeDay(c, now) < c.days ? todayTarget(c, p.workouts, new Date(now.getTime() + 86_400_000)) : 0;
    return { streak: streak(p.workouts, now), tomorrow, exercise: c?.exercise ?? exercise };
  }, [phase, exercise]);
  const last = sets[sets.length - 1];
  const totalReps = sets.reduce((s, x) => s + x.reps, 0);
  const isLastPlanned = setNumber >= totalSets;
  const stop = decision ? decision.safety >= 0.5 : false;

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-white">
      {phase !== "setup" && (
        <PoseCamera engine={engine} onEvent={onEvent} onStatus={onStatus} angleJoints={EXERCISES[exercise].joints} skeleton={showSkeleton} />
      )}

      {/* Skeleton on/off during a set. The choice is kept on the device. */}
      {phase === "set" && (
        <button
          onClick={() => {
            const next = !showSkeleton;
            setSkeleton(next);
            localStorage.setItem(SKELETON_KEY, next ? "1" : "0");
          }}
          aria-pressed={showSkeleton}
          aria-label={`${t("skeleton")} ${showSkeleton ? t("on") : t("off")}`}
          className="absolute right-4 top-4 z-10 flex h-11 items-center gap-2 rounded-full bg-black/60 px-3 text-sm font-semibold backdrop-blur hover:bg-black/80 sm:right-6 sm:top-6 sm:px-4"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden style={{ color: showSkeleton ? "var(--accent)" : "rgb(255 255 255 / .5)" }}>
            <circle cx="12" cy="4" r="2" />
            <path d="M12 6v7M7 9l5 1 5-1M12 13l-3 7M12 13l3 7" />
            {!showSkeleton && <path d="M4 4l16 16" />}
          </svg>
          {/* Phones: the icon alone (the slash shows "off"), so the top row fits. */}
          <span className="hidden sm:inline">{t("skeleton")}</span>
          <span className={`hidden sm:inline ${showSkeleton ? "text-[var(--accent)]" : "text-white/50"}`}>{showSkeleton ? t("on") : t("off")}</span>
        </button>
      )}

      {/* Top bar */}
      {phase !== "setup" && (
        <div className="pointer-events-none absolute left-4 top-4 flex h-11 items-center gap-3 rounded-full bg-black/60 px-2 backdrop-blur sm:left-6 sm:top-6 sm:px-4">
          <span className="text-lg font-semibold sm:hidden"><Logo size={28} name={false} /></span>
          <span className="hidden text-lg font-semibold sm:inline"><Logo size={28} /></span>
          <span className={`pr-2 text-sm text-white/70 sm:pr-0 ${test ? "hidden sm:inline" : ""}`}>
            {t(EXERCISES[exercise].label)} · {t("set_of", { i: setNumber, n: totalSets })}
          </span>
          {voice.speaking && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--accent)" }} />}
        </div>
      )}

      {/* SETUP */}
      {phase === "setup" && (
        <div className="absolute inset-0 grid place-items-center overflow-auto p-8">
          <div className="flex w-full max-w-xl flex-col gap-7">
            <h1 className="text-[1.375rem] font-bold">
              <Logo size={46} />
            </h1>
            {test ? (
              <div className="flex flex-col gap-3">
                <p className="t-heading">{t("check_title")}</p>
                <p className="t-body text-lg">{t("check_body_live")}</p>
              </div>
            ) : (
              <>
              <Choice label={t("coach_language")}>
                {(Object.keys(LANGUAGES) as LangCode[]).map(code => (
                  <Pill key={code} on={code === lang} onClick={() => setLang(code)}>
                    {LANGUAGES[code].label}
                  </Pill>
                ))}
              </Choice>
              <Choice label={t("edit_exercise")}>
                {(Object.keys(EXERCISES) as Exercise[]).map(ex => (
                  <Pill key={ex} on={ex === exercise} onClick={() => setExercise(ex)}>
                    {t(EXERCISES[ex].label)}
                  </Pill>
                ))}
              </Choice>
              <Choice label={t("reps_per_set")}>
                {[...new Set([2, 5, 10, 15, 20, targetReps])].sort((a, b) => a - b).map(n => (
                  <Pill key={n} on={n === targetReps} onClick={() => setTargetReps(n)}>
                    {n}
                  </Pill>
                ))}
              </Choice>
              <Choice label={t("sets_label")}>
                {[...new Set([1, 2, 3, 4, 5, totalSets])].sort((a, b) => a - b).map(n => (
                  <Pill key={n} on={n === totalSets} onClick={() => setTotalSets(n)}>
                    {n}
                  </Pill>
                ))}
              </Choice>
              </>
            )}
            <button
              onClick={begin}
              className="mt-2 rounded-full px-10 py-4 text-xl font-semibold text-black"
              style={{ background: "var(--accent)" }}
            >
              {test ? t("check_start_short") : t("start_workout")}
            </button>
            <p className="t-small">
              {!test && <span className="t-body mb-1 block">{t(EX[exercise].tip)}</span>}
              {t("setup_tip")}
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
            {!test && <span className="text-[0.55em] text-white/90">/ {targetReps}</span>}
          </div>
          {flag && (
            <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 rounded-full border-2 border-[var(--accent)] bg-black/70 px-5 py-2 text-xl font-semibold">
              ⚠️ {t(FLAG_TEXT[flag])}
            </div>
          )}
          {status === "running" && !inView && (
            <div className="pointer-events-none absolute inset-x-4 bottom-8 flex justify-center">
              <span className={CAPTION}>
              {t("step_back_view")}
              </span>
            </div>
          )}
          {status === "running" && inView && exercise === "pushup" && !positioned && (
            <div className="pointer-events-none absolute inset-x-4 bottom-8 flex justify-center">
              <span className={CAPTION}>
              {t("pushup_position")}
              </span>
            </div>
          )}
          {test && (
            // Big enough to read from 2 metres away, lime for the last 10 seconds.
            <div className="pointer-events-none absolute left-1/2 top-[4.5rem] -translate-x-1/2 rounded-[2rem] bg-black/70 px-8 py-2 text-center backdrop-blur sm:top-4">
              <span
                className={`block text-[clamp(56px,9vw,120px)] font-bold leading-none tabular-nums ${clockOn && testLeft <= 10 ? "animate-pulse" : ""}`}
                style={{ color: testLeft <= 10 ? "var(--accent)" : undefined }}
              >
                0:{String(testLeft).padStart(2, "0")}
              </span>
              {!clockStarted && <span className="mt-1 block whitespace-nowrap text-[clamp(14px,1.8vw,20px)] font-semibold text-white/70">{t("clock_waits")}</span>}
            </div>
          )}
          <button
            onClick={test ? finishTest : finishSet}
            className="absolute bottom-6 right-6 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur hover:bg-white/20"
          >
            {t("end_set")}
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
            <p className="text-6xl font-semibold">
              <span className="t-display">{last.reps}</span> {t("reps_word")}
            </p>
            <p className="t-title">
              {setNumber >= totalSets ? t("last_set_done") : t("set_complete", { n: setNumber })}
            </p>
            <p className="t-body">{t("form_score", { n: last.formScore })}</p>
          </div>
        </div>
      )}

      {/* REST + PRISM DECISION */}
      {phase === "rest" && (
        <div className="absolute inset-0 grid place-items-center overflow-auto bg-black/80 p-8 pb-40 backdrop-blur-md">
          <div className="grid w-full max-w-4xl items-center gap-10 md:grid-cols-2">
            <div className="oms-big-gauge flex flex-col items-center gap-3 text-center">
              {decision ? (
                <Gauge
                  value={Math.round((stop ? 0 : decision.push) * 100)}
                  label={stop ? t("g_stop") : decision.push >= 0.7 ? t("g_strong") : decision.push >= 0.4 ? t("g_ask") : t("g_enough")}
                  detail={`Sarvam Prism · ${decision.source === "prism" ? `${decision.ms} ms` : t("offline")}`}
                  thresholds={[
                    { from: 0, tone: "danger", label: t("th_rest") },
                    { from: 40, tone: "warning", label: t("th_maybe") },
                    { from: 70, tone: "accent", label: t("th_go") },
                  ]}
                />
              ) : (
                <TextShimmer as="p" className="t-body">{t("checking_set")}</TextShimmer>
              )}
            </div>
            <div className="flex flex-col items-center gap-5 text-center">
              <p className="t-label">{t("th_rest")}</p>
              <p className="inherit-type text-8xl font-bold tabular-nums" style={{ color: "var(--accent)" }}>
                <AnimatedCounter value={restLeft} />
              </p>
              {last && (
                <p className="t-body">
                  {t("set_summary", { n: setNumber, reps: last.reps, f: last.formScore })}
                </p>
              )}
              <div className="flex w-full max-w-xs flex-col gap-3">
                {!stop && (
                  <button
                    onClick={() => startSet(setNumber + 1)}
                    className="rounded-full px-8 py-4 text-lg font-semibold text-black"
                    style={{ background: "var(--accent)" }}
                  >
                    {isLastPlanned ? t("one_more_btn") : t("start_set_n", { n: setNumber + 1 })}
                  </button>
                )}
                <button onClick={() => finishWorkout()} className="rounded-full border border-white/25 px-8 py-4 text-lg font-semibold">
                  {t("done_today")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WORKOUT COMPLETE */}
      {phase === "done" && (
        <div className="absolute inset-0 grid place-items-center overflow-auto bg-black/85 p-8 pb-40 backdrop-blur-md">
          {heard?.intent !== "pain" && !nextUp && <Confetti />}
          <div className="relative flex flex-col items-center gap-4 text-center">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="t-heading"
            >
              {heard?.intent === "pain" ? t("pain_title") : nextUp ? t("block_done") : t("done_title")}
            </motion.p>
            <motion.p
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.25 }}
              className="t-display text-[clamp(110px,22vw,160px)]"
            >
              {totalReps}
            </motion.p>
            <p className="t-body text-lg text-white/80">
              {t("done_summary", {
                ex: t(EX[exercise].plural),
                sets: sets.length === 1 ? t("sets_one") : t("sets_n", { n: sets.length }),
                f: workoutFormScore(sets),
              })}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {sets.map((x, i) => (
                <span key={i} className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/80">
                  {t("set_chip", { n: i + 1, reps: x.reps, f: x.formScore })}
                  {i >= totalSets && t("bonus")}
                </span>
              ))}
            </div>

            {nextUp && <NextBlock t={t} block={nextUp} lang={lang} onStop={() => (voice.stop(), setNextUp(null))} />}

            {/* Prism bonus offer */}
            {!first && bonus === "pending" && <TextShimmer as="p" className="t-body mt-4">{t("checking_more")}</TextShimmer>}
            {!first && bonus && bonus !== "pending" && bonus.safety < 0.5 && bonus.push >= 0.4 && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 flex items-center gap-6 rounded-3xl border border-[var(--accent)]/40 bg-white/5 p-5 text-left"
              >
                <div className="text-5xl font-bold tabular-nums" style={{ color: "var(--accent)" }}>
                  {Math.round(bonus.push * 100)}%
                </div>
                <div className="flex flex-col gap-2">
                  <p className="t-title text-lg">
                    {bonus.push >= 0.7 ? t("still_one_more") : t("ask_call")}
                  </p>
                  <p className="t-small text-xs">
                    Sarvam Prism · {bonus.source === "prism" ? `${bonus.ms} ms` : t("offline")}
                  </p>
                  <button
                    onClick={() => startSet(setNumber + 1)}
                    className="self-start rounded-full px-6 py-2 font-semibold text-black"
                    style={{ background: "var(--accent)" }}
                  >
                    {t("one_more_btn")}
                  </button>
                </div>
              </motion.div>
            )}
            {!first && bonus && bonus !== "pending" && (bonus.safety >= 0.5 || bonus.push < 0.4) && (
              <p className="mt-4 text-white/60">
                {bonus.safety >= 0.5 ? t("stop_rest") : t("enough_rest")}
              </p>
            )}

            {!first && !nextUp && after && (
              <div className="flex flex-wrap justify-center gap-2 text-sm font-semibold">
                {after.streak > 0 && <span className="rounded-full bg-white/10 px-4 py-2">{t("streak", { n: after.streak })}</span>}
                {after.tomorrow > 0 && (
                  <span className="rounded-full px-4 py-2 text-black" style={{ background: "var(--accent)" }}>
                    {t("tomorrow_target", { n: after.tomorrow, ex: t(EX[after.exercise].plural) })}
                  </span>
                )}
              </div>
            )}

            {nextUp ? null : first ? (
              <div className="mt-4 flex flex-col items-center gap-4">
                <p className="t-title max-w-md">{t("first_done")}</p>
                <Link
                  href="/setup"
                  onClick={() => voice.stop()}
                  className="rounded-full px-10 py-4 text-xl font-semibold text-black"
                  style={{ background: "var(--accent)" }}
                >
                  {t("make_plan")}
                </Link>
              </div>
            ) : (
              <div className="mt-4 flex gap-3">
                <Link
                  href="/"
                  onClick={() => voice.stop()}
                  className="rounded-full border border-white/25 px-10 py-4 text-lg font-semibold"
                >
                  {t("home")}
                </Link>
                <button
                  onClick={() => go("setup")}
                  className="rounded-full border border-white/25 px-10 py-4 text-lg font-semibold"
                >
                  {t("new_workout")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {mealStep === "open" && (
        <MealLog lang={lang} autoListen onClose={() => setMealStep("closed")} onSaved={() => setMealStep("closed")} />
      )}

      {/* Voice reply status */}
      {(phase === "rest" || phase === "done") && (listenOpen || mic.state !== "idle" || heard) && (
        <VoiceReply
          state={mic.state}
          level={mic.level}
          available={mic.available}
          hint={tomorrowOpen ? TOMORROW_HINT[lang] : REPLY_HINT[lang]}
          heard={heard}
          canListen={listenOpen}
          t={t}
          onListen={() => {
            tries.current = 0;
            void listenRef.current();
          }}
        />
      )}

      {/* Camera problems */}
      {phase === "set" && status !== "running" && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-8 text-center">
          <div>
            <p className="text-2xl font-semibold">
              {status === "loading" && <TextShimmer>{t("cam_loading")}</TextShimmer>}
              {status === "denied" && t("cam_denied")}
              {status === "unsupported" && t("cam_unsupported")}
              {status === "error" && t("cam_error")}
            </p>
            {status === "denied" && <p className="t-body mt-2">{t("cam_denied_help")}</p>}
            {status === "unsupported" && <p className="t-body mt-2">{t("cam_unsupported_help")}</p>}
            {status === "error" && <p className="t-body mt-2">{t("cam_error_help")}</p>}
          </div>
        </div>
      )}
    </main>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="t-label">{label}</p>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border-2 px-5 py-2.5 text-base font-semibold transition-colors"
      style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .15)", background: on ? "var(--accent-subtle)" : "transparent" }}
    >
      {children}
    </button>
  );
}

/** A short lime and white burst for the finish screen. */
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

function VoiceReply({
  state,
  level,
  available,
  hint,
  heard,
  canListen,
  onListen,
  t,
}: {
  state: ListenState;
  level: number;
  available: boolean;
  hint: string;
  heard: ReplyResult | null;
  canListen: boolean;
  onListen: () => void;
  t: ReturnType<typeof ui>;
}) {
  return (
    <div className="absolute inset-x-4 bottom-8 flex flex-col items-center gap-3 text-center">
      {heard && state === "idle" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`${CAPTION} flex flex-col items-center gap-1`}>
          <p>“{heard.transcript || "…"}”</p>
          <p className={CAPTION_SUB}>
            → {t(INTENT_LABEL[heard.intent])} · Saaras {heard.ms.stt} ms · Prism {heard.ms.prism} ms
          </p>
        </motion.div>
      )}
      {state === "listening" && (
        <div className={`${CAPTION} flex items-center gap-4`}>
          <motion.span
            className="block h-12 w-12 shrink-0 rounded-full"
            style={{ background: "var(--accent)" }}
            animate={{ scale: 1 + level * 0.8, opacity: 0.6 + level * 0.4 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          />
          <div className="text-left">
            <p>{t("listening")}</p>
            <p className={CAPTION_SUB}>{t("say_hint", { hint })}</p>
          </div>
        </div>
      )}
      {state === "thinking" && (
        <div className={CAPTION}>
          <TextShimmer as="p">{t("thinking")}</TextShimmer>
        </div>
      )}
      {state === "idle" && canListen && available && (
        <button onClick={onListen} className="inline-flex min-h-14 items-center gap-3 rounded-full border border-white/25 bg-black/70 px-6 py-3 text-[clamp(18px,2.4vw,26px)] font-semibold backdrop-blur hover:bg-white/10">
          <MicIcon className="shrink-0 text-[var(--accent)]" />
          {t("answer_voice", { hint })}
        </button>
      )}
      {!available && <p className={`${CAPTION_SUB} rounded-full bg-black/70 px-5 py-2 backdrop-blur`}>{t("mic_blocked")}</p>}
    </div>
  );
}

const NEXT_SECONDS = 8;

/** Between exercises in a session: the next one, starting by itself after a short countdown (you're 2 m away). */
function NextBlock({ t, block, lang, onStop }: { t: ReturnType<typeof ui>; block: Block; lang: string; onStop: () => void }) {
  const router = useRouter();
  const [left, setLeft] = useState(NEXT_SECONDS);
  const href = blockHref(block, lang);
  useEffect(() => {
    if (left <= 0) {
      // Client navigation: the page remounts for the new link (see Keyed) and keeps permission to play sound.
      router.push(href);
      return;
    }
    const id = setTimeout(() => setLeft(n => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, href, router]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-4 flex w-full max-w-md flex-col gap-4 rounded-3xl border border-[var(--accent)]/40 bg-white/5 p-5 text-left"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="t-label">{t(`role_${block.role}`)}</p>
          <p className="t-title mt-1">{t(EX[block.exercise].label)}</p>
          <p className="t-body">{block.sets} × {block.reps}</p>
        </div>
        <span className="t-display text-6xl">{left}</span>
      </div>
      <div className="flex gap-3">
        <a href={href} onClick={e => (e.preventDefault(), router.push(href))} className="flex-1 rounded-full py-3 text-center text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
          {t("next_now")}
        </a>
        <button onClick={onStop} className="rounded-full border border-white/25 px-5 py-3 font-semibold">
          {t("stop_here")}
        </button>
      </div>
    </motion.div>
  );
}
