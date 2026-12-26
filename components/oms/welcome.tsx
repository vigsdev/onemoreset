"use client";

import { InViewTitle } from "@/components/arc/in-view-title/in-view-title";
import { PlayIcon, SpeakerIcon } from "./icons";
import Link from "next/link";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import type { ui } from "@/lib/i18n/ui";
import { clipUrl } from "@/lib/coach/voice-config";
import type { LangCode } from "@/lib/sarvam/languages";

type T = ReturnType<typeof ui>;

/** First visit: what OMS is, a tap to hear the anna, how it works, and one button to start. */
export function Welcome({ t, lang }: { t: T; lang: LangCode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const play = () => {
    audio.current?.pause();
    const a = new Audio(clipUrl({ kind: "line", id: "welcome", priority: 0 }, lang));
    audio.current = a;
    a.onended = () => setPlaying(false);
    setPlaying(true);
    a.play().catch(() => setPlaying(false));
  };

  return (
    <div className="flex flex-col gap-14 lg:gap-20">
      <section className="grid items-center gap-6 sm:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="order-2 flex flex-col gap-6 lg:order-1">
          <p className="t-label" style={{ color: "var(--accent)" }}>
            {t("welcome_kicker")}
          </p>
          <h1 className="text-6xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">{t("welcome_title")}</h1>
          <p className="t-body max-w-xl text-lg sm:text-xl">{t("welcome_body")}</p>
          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center">
            <Link
              href={`/workout?ex=squat&reps=5&sets=1&lang=${lang}&go=1&first=1`}
              className="rounded-full px-10 py-4 text-center text-xl font-semibold text-black"
              style={{ background: "var(--accent)" }}
            >
              {t("try_first")}
            </Link>
            <Link href="/setup" className="text-center text-white/55 underline-offset-4 hover:underline">
              {t("make_plan")} →
            </Link>
          </div>
        </div>

        <div className="order-1 flex flex-col items-center gap-5 lg:order-2">
          <button onClick={play} aria-label={t("welcome_tap")} className="relative grid place-items-center">
            <motion.span
              aria-hidden
              className="absolute rounded-full"
              style={{ width: "120%", height: "120%", background: "radial-gradient(circle, rgb(184 244 8 / .28), transparent 65%)" }}
              animate={{ scale: playing ? [1, 1.15, 1] : [1, 1.05, 1] }}
              transition={{ duration: playing ? 0.8 : 3, repeat: Infinity }}
            />
            <motion.span
              className="block h-32 w-32 rounded-full sm:h-56 sm:w-56"
              style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)", boxShadow: "0 0 80px rgb(184 244 8 / .35)" }}
              animate={{ scale: playing ? [1, 1.06, 0.98, 1.04, 1] : 1 }}
              transition={{ duration: 0.9, repeat: playing ? Infinity : 0 }}
              whileTap={{ scale: 0.95 }}
            />
          </button>
          <p className="flex items-center gap-2 text-base font-semibold text-white/75">
            <span className="text-[var(--accent)]">{playing ? <SpeakerIcon /> : <PlayIcon />}</span>
            {t("welcome_tap")}
          </p>
          <p className="max-w-xs text-center text-white/45">{t("welcome_sample")}</p>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <InViewTitle as="h2" className="t-title text-2xl" text={t("how_title")} />
        <ol className="grid gap-3 md:grid-cols-3">
          {([1, 2, 3] as const).map(n => (
            <li key={n} className="flex flex-col gap-3 rounded-3xl bg-white/5 p-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl text-sm font-bold text-black" style={{ background: "var(--accent)" }}>
                {String(n).padStart(2, "0")}
              </span>
              <p className="t-title text-lg">{t(`how_${n}_t`)}</p>
              <p className="t-body">{t(`how_${n}_b`)}</p>
            </li>
          ))}
        </ol>
        <p className="t-small flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          {t("privacy")}
        </p>
      </section>
    </div>
  );
}
