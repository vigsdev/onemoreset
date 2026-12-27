"use client";

import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { ActionButton, ArrowIcon, EditIcon, ReplayIcon, WalkIcon } from "./icons";
import type { Profile } from "@/lib/progress/profile";
import { Logo } from "@/components/oms/logo";
import { useEffect, useRef, useState } from "react";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { FEELINGS, type CheckIn, type Feeling } from "@/lib/progress/checkin";
import { dayKey, type Summary } from "@/lib/progress/plan";
import { saveCheckIn } from "@/lib/progress/store";
import type { LangCode } from "@/lib/sarvam/languages";
import type { CheckInContext, CheckInResponse } from "@/app/api/checkin/route";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;
type Step = "ask" | "asking" | "listening" | "thinking" | "error";

/** Plays a clip and resolves when it ends, fails, or is blocked. */
function playToEnd(url: string) {
  return new Promise<void>(resolve => {
    const a = new Audio(url);
    a.onended = a.onerror = () => resolve();
    a.play().catch(() => resolve());
  });
}

/** Anna asks how you are today. Talk, or tap a feeling; today's target changes with the answer. */
export function CheckInCard({
  t,
  lang,
  s,
  proteinGoal,
  who,
  onDone,
}: {
  t: T;
  lang: string;
  s: Summary;
  proteinGoal: number | null;
  /** Age, reason and minutes from the profile, so anna can describe the whole session. */
  who?: Pick<Profile, "age" | "why" | "minutes"> | null;
  /** `spoken` resolves when anna has finished saying her reply (at once if there's no audio). */
  onDone: (reply: CheckInResponse, spoken: Promise<void>) => void;
}) {
  const mic = useVoiceReply();
  const [step, setStep] = useState<Step>("ask");
  const [error, setError] = useState("");
  const asked = useRef(false);
  /** Whether the question was heard: browsers often block sound until the first tap. */
  const askHeard = useRef(false);
  const askUrl = `/audio/${lang}/${DEFAULT_VOICE[lang as LangCode]}/checkin_ask.mp3`;

  // Anna asks out loud once. If the browser blocks it, she asks again on the first tap.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const a = new Audio(askUrl);
    a.play().then(() => (askHeard.current = true)).catch(() => {});
    return () => a.pause();
  }, [askUrl]);

  async function send(body: FormData) {
    const ch = s.challenge!;
    const context: CheckInContext = {
      name: s.name,
      exercise: s.exercise,
      base: ch.base,
      goal: ch.goal,
      day: ch.day,
      days: ch.days,
      yesterday: s.yesterday,
      daysSinceLast: s.doneToday > 0 ? 0 : s.daysSinceLast,
      streak: s.streak,
      proteinYesterday: s.proteinYesterday,
      proteinGoal,
      hour: new Date().getHours(),
      doneToday: s.doneToday,
      who: who ?? undefined,
    };
    body.append("lang", lang);
    body.append("context", JSON.stringify(context));
    setStep("thinking");
    try {
      const res = await fetch("/api/checkin", { method: "POST", body });
      const r = (await res.json()) as CheckInResponse & { error?: string };
      if (res.status === 422) {
        setError(t("meal_silence"));
        return setStep("error");
      }
      if (!res.ok) throw new Error(r.error);
      const now = new Date();
      saveCheckIn(dayKey(now), { day: dayKey(now), at: now.toISOString(), feeling: r.feeling, transcript: r.transcript, lang, reply: r.text });
      const spoken = r.audio ? playToEnd(r.audio) : Promise.resolve();
      onDone(r, spoken);
    } catch {
      setError(t("meal_offline"));
      setStep("error");
    }
  }

  async function talk() {
    setError("");
    // One tap does it all: anna asks (if she couldn't before), then the mic opens.
    if (!askHeard.current) {
      askHeard.current = true;
      setStep("asking");
      await playToEnd(askUrl);
    }
    setStep("listening");
    const clip = await mic.listen({ maxMs: 12_000, endSilenceMs: 1300, startTimeoutMs: 7000 });
    mic.done();
    if (!clip) {
      setError(mic.available ? t("meal_silence") : t("meal_mic_off"));
      return setStep("error");
    }
    const f = new FormData();
    f.append("audio", clip, "checkin.webm");
    send(f);
  }

  function pick(feeling: Feeling) {
    const f = new FormData();
    f.append("feeling", feeling);
    send(f);
  }

  const listening = step === "listening";
  const busy = step === "thinking" || step === "asking";
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-[var(--accent)]/30 bg-white/5 p-7">
      <div className="flex items-center gap-5">
        <button
          onClick={listening ? mic.stop : talk}
          disabled={busy}
          aria-label={listening ? t("meal_done_talking") : t("meal_talk")}
          className="grid h-20 w-20 shrink-0 place-items-center rounded-full text-black transition-transform disabled:opacity-60"
          style={{
            background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)",
            boxShadow: `0 0 ${20 + mic.level * 50}px rgb(184 244 8 / ${0.3 + mic.level * 0.4})`,
            transform: `scale(${1 + mic.level * 0.12})`,
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
        <div>
          <p className="t-title">{t("checkin_q")}</p>
          <p className="t-body mt-1" aria-live="polite" style={{ color: listening ? "var(--accent)" : undefined }}>
            {step === "ask" && t("checkin_sub")}
            {step === "asking" && <TextShimmer>{t("voice_asking")}</TextShimmer>}
            {listening && t("meal_listening")}
            {busy && <TextShimmer>{t("thinking")}</TextShimmer>}
            {step === "error" && error}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="t-small">{t("checkin_or_tap")}</p>
        <div className="flex flex-wrap gap-2">
          {FEELINGS.map(f => (
            <button
              key={f}
              disabled={busy || listening}
              onClick={() => pick(f)}
              className="rounded-full border border-white/15 px-4 py-2 font-semibold hover:bg-white/10 disabled:opacity-50"
            >
              {t(`feel_${f}`)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** After the check-in: what anna said, and a way to answer again. */
export function CheckInReply({ t, text, audio, onRedo }: { t: T; text: string; audio: string | null; onRedo: () => void }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl bg-white/5 px-5 py-4">
      <span className="mt-1 shrink-0" aria-hidden>
        <Logo size={36} name={false} />
      </span>
      <div className="flex flex-1 flex-col gap-2">
        <p className="t-label">{t("anna_says")}</p>
        <p className="t-body text-white/85">{text}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {audio && (
            <ActionButton icon={<ReplayIcon />} onClick={() => new Audio(audio).play().catch(() => {})}>
              {t("play_again")}
            </ActionButton>
          )}
          <ActionButton icon={<EditIcon />} onClick={onRedo}>
            {t("change_answer")}
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

const clip = (lang: string, id: string) => `/audio/${lang}/${DEFAULT_VOICE[lang as LangCode]}/${id}.mp3`;

/**
 * Pain or unwell: no reps, but a slow 10-minute walk if it feels okay, and then they come back and tell anna.
 * Coming back is the habit we want to keep, so a walk counts for the streak.
 */
export function RestWalk({ t, lang, checkin, onChange, onWorkOut }: { t: T; lang: string; checkin: CheckIn; onChange: () => void; onWorkOut: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const walking = !!checkin.walkStartedAt && !checkin.walkedAt;
  useEffect(() => {
    if (!walking) return;
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [walking]);
  const minutes = walking ? Math.max(0, Math.floor((now - Date.parse(checkin.walkStartedAt!)) / 60_000)) : 0;

  const update = (patch: Partial<CheckIn>, line: string) => {
    saveCheckIn(checkin.day, { ...checkin, ...patch });
    new Audio(clip(lang, line)).play().catch(() => {});
    setNow(Date.now());
    onChange();
  };

  if (checkin.walkedAt)
    return (
      <div className="flex flex-col gap-2">
        <p className="t-label" style={{ color: "var(--accent)" }}>{t("rest_label")}</p>
        <p className="t-title">{t("walk_done")}</p>
      </div>
    );
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p className="t-label" style={{ color: "var(--accent)" }}>{t("rest_label")}</p>
        <p className="t-title">{t("walk_title")}</p>
        <p className="t-body">{t("walk_body")}</p>
      </div>
      {walking ? (
        <>
          <div className="flex items-center gap-4 rounded-2xl bg-white/5 px-5 py-4">
            <WalkIcon width={28} height={28} className="text-[var(--accent)]" />
            <div className="flex flex-col gap-1">
              <span className="t-label">{t("walk_label")}</span>
              <span className="flex items-baseline gap-2">
                <span className="t-display text-5xl">{minutes}</span>
                <span className="t-body">{t("min_unit")}</span>
              </span>
            </div>
          </div>
          <button
            onClick={() => update({ walkedAt: new Date().toISOString() }, "walk_back")}
            className="rounded-full px-8 py-4 text-lg font-semibold text-black"
            style={{ background: "var(--accent)" }}
          >
            {t("walk_back_btn")}
          </button>
        </>
      ) : (
        <button
          onClick={() => update({ walkStartedAt: new Date().toISOString() }, "walk_go")}
          className="flex items-center justify-center gap-2 rounded-full px-8 py-4 text-lg font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          <WalkIcon />
          {t("walk_start")}
        </button>
      )}
      <ActionButton icon={<ArrowIcon />} onClick={onWorkOut} className="self-start">
        {t("rest_anyway")}
      </ActionButton>
    </div>
  );
}
