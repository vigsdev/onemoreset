"use client";

import { motion, AnimatePresence } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { CloseIcon, KeyboardIcon, PlusIcon, SendIcon, SpeakerIcon, WaveIcon } from "./icons";
import { blockHref } from "./session";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { talkFacts, type TalkAction, type TalkResponse } from "@/lib/coach/talk";
import { loadProgress, saveChat, saveCheckIn, saveLang, saveMeal, saveMemory, saveProfile, saveProgress } from "@/lib/progress/store";
import { LANGUAGES } from "@/lib/sarvam/languages";
import { dayKey, summary, type ChatTurn, type Progress } from "@/lib/progress/plan";
import { todaySession } from "@/lib/progress/session";
import type { MealItem, MealResult } from "@/lib/meal/types";
import { EX } from "@/lib/exercises";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;
type Phase = "idle" | "listening" | "thinking" | "speaking";
/** What an action did, shown under anna's answer. `before` is the saved state to go back to on undo. */
type Done = { kind: "ok" | "busy" | "fail" | "start" | "undone"; text: string; before?: Progress; href?: string; ex?: string };

/** Saves a meal's items, one record per meal and day, like the meal log does. */
function saveItems(items: MealItem[], transcript: string, lang: string) {
  const now = new Date();
  const groups = new Map<string, MealItem[]>();
  for (const it of items) groups.set(`${it.meal}|${it.daysAgo}`, [...(groups.get(`${it.meal}|${it.daysAgo}`) ?? []), it]);
  for (const [key, group] of groups) {
    const [meal, daysAgo] = key.split("|");
    saveMeal({ at: now.toISOString(), day: dayKey(new Date(now.getTime() - Number(daysAgo) * 86_400_000)), meal: meal as MealItem["meal"], items: group, transcript, lang });
  }
}

/** A few milliseconds of silence as a WAV, played on the opening tap so the browser lets anna speak later. */
export function silentWav() {
  const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  let bin = "";
  new Uint8Array(buf).forEach(b => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/**
 * Talk to anna: a full-screen voice chat about anything fitness.
 * Tap the orb and talk; anna answers out loud, then listens again so the chat runs hands-free.
 * `player` is an audio element the opening tap already unlocked.
 */
export function Talk({ t, lang, player, onClose, onChange }: { t: T; lang: string; player: RefObject<HTMLAudioElement | null>; onClose: () => void; /** Saved progress changed in a way the screen shows (language, name). */ onChange: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>(() => loadProgress().chat ?? []);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [lastAudio, setLastAudio] = useState<string | null>(null);
  const [acts, setActs] = useState<Record<string, Done>>({});
  const router = useRouter();
  const voice = useVoiceReply();
  const handsFree = useRef(false);
  const open = useRef(true);
  const list = useRef<HTMLDivElement>(null);
  const turnsRef = useRef(turns);
  turnsRef.current = turns;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [turns, phase]);

  // Escape closes; closing stops anna mid-sentence and the mic.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    open.current = false;
    handsFree.current = false;
    voice.stop();
    player.current?.pause();
    onClose();
  }

  function play(url: string) {
    const a = player.current ?? new Audio();
    player.current = a;
    a.onended = () => {
      if (!open.current) return;
      setPhase("idle");
      if (handsFree.current) void listenTurn(true);
    };
    a.src = url;
    setPhase("speaking");
    a.play().catch(() => setPhase("idle")); // blocked: the replay button on the bubble covers it
  }

  // No check-in yet today and a plan to change: anna opens by asking how they are.
  const [askFeel] = useState(() => {
    const p = loadProgress();
    return !!p.challenge && !(p.checkins ?? []).some(c => c.day === dayKey(new Date()));
  });
  const greeting = askFeel ? t("checkin_q") : t("talk_hello");

  /** `auto`: the mic reopened by itself after anna spoke, so silence or noise just ends the chat quietly. */
  async function send(input: { audio?: Blob; text?: string; auto?: boolean }) {
    setPhase("thinking");
    setError("");
    setSaved("");
    const before = turnsRef.current;
    const now = new Date();
    if (input.text) setTurns([...before, { role: "user", text: input.text, at: now.toISOString() }]);
    const f = new FormData();
    f.append("lang", lang);
    const history = before.length ? before.slice(-8).map(({ role, text, action }) => ({ role, text, action })) : [{ role: "anna", text: greeting }];
    f.append("history", JSON.stringify(history));
    f.append("facts", JSON.stringify(talkFacts(loadProgress(), now)));
    if (input.audio) f.append("audio", input.audio, `talk.${input.audio.type.includes("mp4") ? "mp4" : "webm"}`);
    else f.append("text", input.text ?? "");
    try {
      const res = await fetch("/api/talk", { method: "POST", body: f });
      if (!open.current) return;
      if (res.status === 422) {
        setTurns(before);
        if (!input.auto) setError(t("talk_fail"));
        setPhase("idle");
        handsFree.current = false;
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as TalkResponse;
      const at = new Date().toISOString();
      const next: ChatTurn[] = [...before, { role: "user", text: d.transcript, at }, { role: "anna", text: d.reply, at, ...(d.action ? { action: d.action } : {}) }];
      setTurns(next);
      saveChat(next);
      if (d.remember) {
        saveMemory({ at, text: d.remember, lang });
        setSaved(d.remember);
      }
      setLastAudio(d.audio);
      if (d.name) {
        const p = loadProgress();
        if (p.profile) saveProfile({ ...p.profile, name: d.name });
        else if (!(p.memories ?? []).some(m => m.text.endsWith(d.name!))) saveMemory({ at, text: `Their name: ${d.name}`, lang });
        onChange();
      }
      if (d.action) {
        if (d.action.type === "start_workout") handsFree.current = false;
        void act(d.action, at, d.transcript, d.reply);
      }
      if (d.audio) play(d.audio);
      else setPhase("idle");
    } catch {
      if (!open.current) return;
      setTurns(before);
      setError(t("talk_error"));
      setPhase("idle");
      handsFree.current = false;
    }
  }

  const mark = (at: string, done: Done) => setActs(a => ({ ...a, [at]: done }));

  /** Carries out what anna said he'd do, and keeps the state from before so it can be undone. */
  async function act(a: TalkAction, at: string, said: string, reply: string) {
    const before = loadProgress();
    const now = new Date();
    if (a.type === "feel") {
      const c = before.challenge;
      if (!c) return;
      const day = dayKey(now);
      saveCheckIn(day, { day, at: now.toISOString(), feeling: a.feeling, transcript: said, lang, reply });
      const ch = summary(loadProgress(), now, c.exercise).challenge;
      if (!ch) return;
      mark(at, { kind: "ok", before, text: ch.rest ? t("act_rest") : t("act_plan", { n: ch.target, ex: t(EX[c.exercise].plural) }) });
    } else if (a.type === "set_minutes") {
      if (!before.profile) return;
      saveProfile({ ...before.profile, minutes: a.minutes });
      mark(at, { kind: "ok", before, text: t("act_minutes", { n: a.minutes }) });
    } else if (a.type === "set_lang") {
      if (a.lang === lang) return;
      saveLang(a.lang);
      onChange();
      mark(at, { kind: "ok", before, text: LANGUAGES[a.lang].label });
    } else if (a.type === "set_name") {
      if (before.profile) saveProfile({ ...before.profile, name: a.name });
      else saveMemory({ at, text: `Their name: ${a.name}`, lang });
      onChange();
      mark(at, { kind: "ok", before, text: a.name });
    } else if (a.type === "log_meal") {
      mark(at, { kind: "busy", text: t("act_meal_busy") });
      try {
        const f = new FormData();
        // Their own words keep "for lunch" / "last night", which decides the meal; anna's summary is the fallback.
        f.append("text", said.length <= 300 ? said : a.food);
        f.append("lang", lang);
        f.append("hour", String(now.getHours()));
        const res = await fetch("/api/meal", { method: "POST", body: f });
        const r = (await res.json()) as MealResult;
        if (!res.ok || !r.items?.length) throw new Error("no items");
        const fresh = loadProgress();
        saveItems(r.items, a.food, lang);
        const g = Math.round(r.items.reduce((n, i) => n + i.protein, 0));
        const food = r.items.map(i => (i.quantity > 1 ? `${i.quantity} ${i.native}` : i.native)).join(", ");
        mark(at, { kind: "ok", before: fresh, text: t("act_meal", { food, g }) });
      } catch {
        mark(at, { kind: "fail", text: t("act_meal_fail") });
      }
    } else if (a.type === "start_workout") {
      const next = todaySession(before, now)?.next;
      // "Start my workout" (or the plan's own exercise) runs today's session from the next block, warm-up first.
      const useNext = next && (!a.exercise || a.exercise === next.exercise || a.exercise === before.challenge?.exercise);
      const ex = useNext ? next.exercise : (a.exercise ?? before.challenge?.exercise ?? "squat");
      const href = useNext ? blockHref(next, lang) : `/workout?ex=${ex}&lang=${lang}&go=1`;
      mark(at, { kind: "start", text: "", href, ex: t(EX[ex].plural) });
    }
  }

  function undo(at: string) {
    const d = acts[at];
    if (!d?.before) return;
    // Back to how things were, keeping the chat and anything anna remembered since.
    const now = loadProgress();
    saveProgress({ ...d.before, chat: now.chat, memories: now.memories });
    onChange();
    mark(at, { kind: "undone", text: t("act_undone") });
  }

  function go(href: string) {
    open.current = false;
    handsFree.current = false;
    voice.stop();
    player.current?.pause();
    onClose();
    router.push(href);
  }

  async function listenTurn(auto = false) {
    setError("");
    setPhase("listening");
    const clip = await voice.listen({ maxMs: 15000, endSilenceMs: 1100, startTimeoutMs: 6000 });
    if (!open.current) return;
    if (!clip) {
      // Nobody spoke: the hands-free chat rests until the next tap.
      handsFree.current = false;
      setPhase("idle");
      voice.done();
      return;
    }
    voice.done();
    await send({ audio: clip, auto });
  }

  function tapOrb() {
    if (phase === "idle") {
      handsFree.current = true;
      void listenTurn();
    } else if (phase === "listening") voice.stop();
    else if (phase === "speaking") {
      handsFree.current = false;
      player.current?.pause();
      setPhase("idle");
    }
  }

  function submitText() {
    const q = text.trim();
    if (!q || phase === "thinking") return;
    setText("");
    handsFree.current = false;
    player.current?.pause();
    void send({ text: q });
  }

  const label = { idle: t("talk_tap"), listening: t("talk_listening"), thinking: t("talk_thinking"), speaking: t("talk_speaking") }[phase];
  const lastAnna = turns.findLastIndex(x => x.role === "anna");

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label={t("talk_open")}
      className="fixed inset-0 z-[60] flex flex-col bg-black"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[55vh]"
        style={{ background: "radial-gradient(60% 60% at 50% 100%, rgb(184 244 8 / .14), transparent 70%)" }}
      />

      <header className="relative mx-auto flex w-full max-w-2xl items-start justify-between gap-4 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-3 sm:px-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t("talk_open")}</h2>
          <p className="t-small mt-0.5">{t("talk_sub")}</p>
        </div>
        <div className="flex items-center gap-2">
          {turns.length > 0 && (
            <button
              onClick={() => (setTurns([]), saveChat([]), setError(""), setSaved(""))}
              className="flex h-11 items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/15"
            >
              <PlusIcon width={16} height={16} />
              {t("talk_new")}
            </button>
          )}
          <button onClick={close} aria-label={t("close")} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/15">
            <CloseIcon />
          </button>
        </div>
      </header>

      <div ref={list} className="relative flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-5 py-4 sm:px-8">
          <Bubble who="anna">{greeting}</Bubble>
          {turns.length === 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {(["talk_s1", "talk_s2", "talk_s3"] as const).map(k => (
                <button
                  key={k}
                  disabled={phase === "thinking"}
                  onClick={() => (handsFree.current = false, void send({ text: t(k) }))}
                  className="rounded-full border border-white/15 px-4 py-2.5 text-left text-[15px] text-white/85 hover:border-[var(--accent)] hover:text-white"
                >
                  {t(k)}
                </button>
              ))}
            </div>
          )}
          {turns.map((x, i) => (
            <Bubble key={x.at + i} who={x.role}>
              {x.text}
              {x.role === "anna" && acts[x.at] && (
                <ActionChip t={t} d={acts[x.at]} speaking={phase === "speaking" && i === lastAnna} onUndo={() => undo(x.at)} onGo={go} onCancel={() => mark(x.at, { kind: "undone", text: t("act_cancel") })} />
              )}
              {i === lastAnna && lastAudio && phase !== "speaking" && (
                <button onClick={() => play(lastAudio)} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)]">
                  <SpeakerIcon width={16} height={16} />
                  {t("talk_replay")}
                </button>
              )}
            </Bubble>
          ))}
          {phase === "thinking" && (
            <Bubble who="anna">
              <span className="flex gap-1.5 py-1" aria-label={t("talk_thinking")}>
                {[0, 1, 2].map(i => (
                  <motion.span
                    key={i}
                    className="h-2 w-2 rounded-full bg-[var(--accent)]"
                    animate={{ opacity: [0.25, 1, 0.25] }}
                    transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
                  />
                ))}
              </span>
            </Bubble>
          )}
        </div>
      </div>

      <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center gap-3 px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] sm:px-8">
        <AnimatePresence>
          {saved && (
            <motion.p
              key={saved}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-full bg-[var(--accent-subtle)] px-4 py-2 text-center text-sm text-[var(--accent)]"
            >
              {t("talk_saved", { m: saved })}
            </motion.p>
          )}
        </AnimatePresence>
        {error && <p className="text-center text-base text-white/80">{error}</p>}
        {!voice.available && <p className="text-center text-sm text-white/55">{t("talk_no_mic")}</p>}

        {voice.available && (
          <>
            <button onClick={tapOrb} disabled={phase === "thinking"} aria-label={label} className="relative grid h-28 w-28 place-items-center">
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full"
                style={{ background: "radial-gradient(circle, rgb(184 244 8 / .35), transparent 68%)" }}
                animate={{ scale: phase === "listening" ? 1.1 + voice.level * 0.6 : phase === "speaking" ? [1, 1.25, 1] : [1, 1.08, 1] }}
                transition={phase === "listening" ? { duration: 0.08 } : { duration: phase === "speaking" ? 0.7 : 2.6, repeat: Infinity }}
              />
              <motion.span
                className="relative grid h-20 w-20 place-items-center rounded-full text-black"
                style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)", boxShadow: "0 0 50px rgb(184 244 8 / .35)" }}
                animate={phase === "thinking" ? { scale: [1, 0.92, 1], opacity: [1, 0.7, 1] } : { scale: 1, opacity: 1 }}
                transition={{ duration: 1, repeat: phase === "thinking" ? Infinity : 0 }}
                whileTap={{ scale: 0.94 }}
              >
                {phase === "speaking" ? <span className="h-6 w-6 rounded-md bg-black" /> : <WaveIcon width={30} height={30} strokeWidth={2.4} />}
              </motion.span>
            </button>
            <p className="t-title text-center text-lg" aria-live="polite">{label}</p>
          </>
        )}

        {typing || !voice.available ? (
          <form onSubmit={e => (e.preventDefault(), submitText())} className="flex w-full items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1.5 pl-5">
            <input
              autoFocus={typing}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder={t("talk_placeholder")}
              maxLength={300}
              className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-white/40"
            />
            <button type="submit" aria-label={t("talk_send")} disabled={!text.trim() || phase === "thinking"} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-black disabled:opacity-40">
              <SendIcon width={18} height={18} />
            </button>
          </form>
        ) : (
          <button onClick={() => setTyping(true)} className="flex items-center gap-2 text-sm text-white/55 hover:text-white">
            <KeyboardIcon width={18} height={18} />
            {t("talk_type")}
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** What anna just did, under her answer: the change with an undo, or a short countdown into the workout. */
function ActionChip({ t, d, speaking, onUndo, onGo, onCancel }: { t: T; d: Done; speaking: boolean; onUndo: () => void; onGo: (href: string) => void; onCancel: () => void }) {
  const [left, setLeft] = useState(3);
  const counting = d.kind === "start" && !speaking;
  useEffect(() => {
    if (!counting || !d.href) return;
    if (left <= 0) return onGo(d.href);
    const id = setTimeout(() => setLeft(n => n - 1), 1000);
    return () => clearTimeout(id);
  }, [counting, left, d.href, onGo]);

  const box = "mt-3 flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px]";
  if (d.kind === "start")
    return (
      <div className={`${box} bg-[var(--accent)] font-semibold text-black`}>
        <span className="flex-1">{t("act_start", { ex: d.ex ?? "", n: Math.max(left, 0) })}</span>
        <button onClick={onCancel} className="rounded-full bg-black/15 px-3 py-1 text-sm hover:bg-black/25">
          {t("act_cancel")}
        </button>
      </div>
    );
  if (d.kind === "undone") return <div className={`${box} bg-white/[.06] text-white/55`}>{d.text}</div>;
  return (
    <div className={`${box} border ${d.kind === "fail" ? "border-white/15 text-white/70" : "border-[var(--accent)]/40 bg-[var(--accent-subtle)]"}`}>
      {d.kind === "busy" ? (
        <motion.span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--accent)]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity }} />
      ) : d.kind === "ok" ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
          <path d="M5 12.5 10 17 19 7" />
        </svg>
      ) : null}
      <span className="flex-1 font-medium">{d.text}</span>
      {d.kind === "ok" && d.before && (
        <button onClick={onUndo} className="shrink-0 text-sm font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline">
          {t("act_undo")}
        </button>
      )}
    </div>
  );
}

function Bubble({ who, children }: { who: "user" | "anna"; children: React.ReactNode }) {
  return who === "anna" ? (
    <div className="flex max-w-[88%] items-start gap-3 self-start">
      <span aria-hidden className="mt-1 h-7 w-7 shrink-0 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)" }} />
      <div className="rounded-3xl rounded-tl-md bg-white/[.07] px-5 py-3.5 text-[17px] leading-relaxed">{children}</div>
    </div>
  ) : (
    <div className="max-w-[80%] self-end rounded-3xl rounded-tr-md bg-[var(--accent)] px-5 py-3.5 text-[17px] leading-relaxed font-medium text-black">{children}</div>
  );
}
