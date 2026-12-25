"use client";

import { useEffect, useRef, useState } from "react";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { DEFAULT_VOICE } from "@/lib/coach/voice-config";
import { FEELINGS, type Feeling } from "@/lib/progress/checkin";
import { dayKey, type Summary } from "@/lib/progress/plan";
import { saveCheckIn } from "@/lib/progress/store";
import type { LangCode } from "@/lib/sarvam/languages";
import type { CheckInContext, CheckInResponse } from "@/app/api/checkin/route";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;
type Step = "ask" | "listening" | "thinking" | "error";

/** Anna asks how you are today. Talk, or tap a feeling; today's target changes with the answer. */
export function CheckInCard({
  t,
  lang,
  s,
  proteinGoal,
  onDone,
}: {
  t: T;
  lang: string;
  s: Summary;
  proteinGoal: number | null;
  onDone: (reply: CheckInResponse) => void;
}) {
  const mic = useVoiceReply();
  const [step, setStep] = useState<Step>("ask");
  const [error, setError] = useState("");
  const asked = useRef(false);

  // Anna asks out loud once. Browsers may block sound before the first tap; the card still works.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const a = new Audio(`/audio/${lang}/${DEFAULT_VOICE[lang as LangCode]}/checkin_ask.mp3`);
    a.play().catch(() => {});
    return () => a.pause();
  }, [lang]);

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
      if (r.audio) new Audio(r.audio).play().catch(() => {});
      onDone(r);
    } catch {
      setError(t("meal_offline"));
      setStep("error");
    }
  }

  async function talk() {
    setError("");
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
  const busy = step === "thinking";
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-[var(--accent)]/30 bg-white/5 p-7">
      <div className="flex items-center gap-5">
        <button
          onClick={listening ? mic.stop : talk}
          disabled={busy}
          aria-label={listening ? t("meal_done_talking") : t("meal_talk")}
          className="grid h-20 w-20 shrink-0 place-items-center rounded-full text-black transition-transform disabled:opacity-60"
          style={{
            background: "radial-gradient(circle at 35% 35%, #ffd29e, var(--accent) 55%, #a64f06)",
            boxShadow: `0 0 ${20 + mic.level * 50}px rgb(255 138 31 / ${0.3 + mic.level * 0.4})`,
            transform: `scale(${1 + mic.level * 0.12})`,
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
        <div>
          <p className="text-2xl font-bold">{t("checkin_q")}</p>
          <p className="mt-1 text-white/60" aria-live="polite" style={{ color: listening ? "var(--accent)" : undefined }}>
            {step === "ask" && t("checkin_sub")}
            {listening && t("meal_listening")}
            {busy && t("thinking")}
            {step === "error" && error}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-white/45">{t("checkin_or_tap")}</p>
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
      <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-black" style={{ background: "var(--accent)" }} aria-hidden>
        ⚡
      </span>
      <div className="flex flex-1 flex-col gap-2">
        <p className="text-lg leading-snug">{text}</p>
        <div className="flex gap-4 text-sm text-white/50">
          {audio && (
            <button onClick={() => new Audio(audio).play().catch(() => {})} className="hover:text-white/80">
              ▶ {t("plan_play_again")}
            </button>
          )}
          <button onClick={onRedo} className="hover:text-white/80">
            {t("change_answer")}
          </button>
        </div>
      </div>
    </div>
  );
}
