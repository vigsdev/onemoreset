"use client";

import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { AboutFields, AboutResponse } from "@/app/api/about/route";
import { clipUrl } from "@/lib/coach/voice-config";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import type { ui } from "@/lib/i18n/ui";
import type { LangCode } from "@/lib/sarvam/languages";

type T = ReturnType<typeof ui>;
type State = "idle" | "asking" | "listening" | "thinking" | "heard" | "failed";

/**
 * Setup by voice. Anna asks "tell me about you", the user answers in one go, and the answer
 * fills in name, age, reason and minutes. Tapping through the questions stays one link away.
 */
export function VoiceSetup({ t, lang, onFilled, onType }: { t: T; lang: LangCode; onFilled: (f: AboutFields) => void; onType: () => void }) {
  const mic = useVoiceReply();
  const [state, setState] = useState<State>("idle");
  const [heard, setHeard] = useState<AboutResponse | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);

  const start = async () => {
    setHeard(null);
    if (!(await mic.prepare())) return setState("failed");
    setState("asking");
    // Anna asks out loud, then the mic opens.
    await new Promise<void>(resolve => {
      audio.current?.pause();
      const a = new Audio(clipUrl({ kind: "line", id: "about_you", priority: 0 }, lang));
      audio.current = a;
      a.onended = () => resolve();
      a.onerror = () => resolve();
      a.play().catch(() => resolve());
    });
    setState("listening");
    const clip = await mic.listen({ maxMs: 20_000, endSilenceMs: 1800, startTimeoutMs: 8000 });
    if (!clip) return (mic.done(), setState("failed"));
    setState("thinking");
    try {
      const form = new FormData();
      form.append("audio", clip, "about.webm");
      form.append("lang", lang);
      const res = await fetch("/api/about", { method: "POST", body: form });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as AboutResponse;
      const f = body.fields;
      if (!f.name && !f.age && !f.why && !f.minutes) throw new Error("nothing usable");
      setHeard(body);
      setState("heard");
    } catch {
      setState("failed");
    } finally {
      mic.done();
    }
  };

  // Hands-off: anna asks as soon as the screen shows. The tap that got here lets the sound play;
  // if the browser still blocks it or the mic, the orb and the tap option stay.
  const started = useRef(false);
  useEffect(() => {
    const id = setTimeout(() => {
      if (started.current) return;
      started.current = true;
      void start();
    }, 400);
    return () => clearTimeout(id);
  });

  const f = heard?.fields;
  const chips = f
    ? [
        f.name,
        f.age && t(`age_${f.age}`),
        f.why && t(`why_${f.why}`),
        f.minutes && t("min_n", { n: f.minutes }),
        f.weightKg && `${f.weightKg} kg`,
      ].filter(Boolean)
    : [];
  const busy = state === "asking" || state === "listening" || state === "thinking";

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <button
        onClick={state === "listening" ? mic.stop : busy ? undefined : start}
        aria-label={state === "listening" ? t("voice_done") : t("voice_start")}
        className="relative grid h-40 w-40 place-items-center"
      >
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full"
          style={{ background: "radial-gradient(circle, rgb(184 244 8 / .3), transparent 65%)" }}
          animate={{ scale: state === "listening" ? 1 + mic.level * 0.6 : busy ? [1, 1.12, 1] : [1, 1.05, 1] }}
          transition={state === "listening" ? { duration: 0.1 } : { duration: busy ? 0.9 : 3, repeat: Infinity }}
        />
        <span
          className="grid h-28 w-28 place-items-center rounded-full text-black"
          style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)", boxShadow: "0 0 60px rgb(184 244 8 / .3)" }}
        >
          {state === "listening" ? (
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
          ) : (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="9" y="3" width="6" height="12" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          )}
        </span>
      </button>

      <div className="flex min-h-24 flex-col items-center gap-2">
        {state === "idle" && (
          <>
            <p className="t-title">{t("voice_start")}</p>
            <p className="t-body max-w-sm">{t("voice_hint")}</p>
          </>
        )}
        {state === "asking" && <TextShimmer as="p" className="t-title">{t("voice_asking")}</TextShimmer>}
        {state === "listening" && (
          <>
            <p className="t-title" style={{ color: "var(--accent)" }}>{t("voice_listening")}</p>
            <p className="t-body max-w-sm">{t("voice_hint")}</p>
          </>
        )}
        {state === "thinking" && <TextShimmer as="p" className="t-title">{t("voice_thinking")}</TextShimmer>}
        {state === "failed" && <p className="t-body max-w-sm text-lg">{mic.available ? t("voice_fail") : t("voice_no_mic")}</p>}
        {state === "heard" && heard && (
          <>
            <p className="t-label">{t("voice_heard")}</p>
            <p className="t-body max-w-md text-white/60">“{heard.transcript}”</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {chips.map((c, i) => (
                <span key={i} className="rounded-full px-4 py-2 font-semibold text-black" style={{ background: "var(--accent)" }}>
                  {c}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex w-full max-w-sm flex-col gap-3">
        {state === "heard" && f && (
          <>
            <button onClick={() => onFilled(f)} className="h-14 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
              {t("voice_ok")}
            </button>
            <button onClick={start} className="h-12 rounded-2xl border border-white/20 font-semibold">
              {t("voice_retry")}
            </button>
          </>
        )}
        {state === "failed" && mic.available && (
          <button onClick={start} className="h-14 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
            {t("voice_retry")}
          </button>
        )}
        {state === "listening" && (
          <button onClick={mic.stop} className="h-14 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
            {t("voice_done")}
          </button>
        )}
        <button onClick={onType} className="py-2 text-white/55 underline-offset-4 hover:underline">
          {t("voice_type")}
        </button>
      </div>
    </div>
  );
}
