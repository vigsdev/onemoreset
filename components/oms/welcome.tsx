"use client";

import { InViewTitle } from "@/components/arc/in-view-title/in-view-title";
import { ArrowIcon, CameraIcon, FoodIcon, MicIcon, PlayIcon, SpeakerIcon, WaveIcon } from "./icons";
import { Logo } from "./logo";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ui } from "@/lib/i18n/ui";
import { clipUrl } from "@/lib/coach/voice-config";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";

type T = ReturnType<typeof ui>;
const CODES = Object.keys(LANGUAGES) as LangCode[];
const REPO = "https://github.com/vigsdev/onemoreset";

/** One shared player for every "hear anna" button on the page, so two never talk over each other. */
function usePlayer() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const play = (id: string, url: string) => {
    audio.current?.pause();
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => setPlaying(null);
    setPlaying(id);
    a.play().catch(() => setPlaying(null));
  };
  useEffect(() => () => audio.current?.pause(), []);
  return { play, playing };
}

const welcomeClip = (lang: LangCode) => clipUrl({ kind: "line", id: "welcome", priority: 0 }, lang);

/** First visit: what OMS is, what anna does, the 11 voices, how it works, and one button to start. */
export function Welcome({ t, lang, onTalk }: { t: T; lang: LangCode; onTalk: () => void }) {
  const { play, playing } = usePlayer();
  const tryHref = `/workout?test=1&ex=squat&lang=${lang}&go=1&first=1`;

  return (
    <div className="flex flex-col gap-20 lg:gap-28">
      {/* Hero */}
      <section className="grid items-center gap-6 sm:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="order-2 flex flex-col gap-6 lg:order-1">
          <p className="t-label" style={{ color: "var(--accent)" }}>
            {t("welcome_kicker")}
          </p>
          <h1 className="text-6xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">{t("welcome_title")}</h1>
          <p className="t-body max-w-xl text-lg sm:text-xl">{t("welcome_body")}</p>
          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center">
            <Link href={tryHref} className="rounded-full px-10 py-4 text-center text-xl font-semibold text-black" style={{ background: "var(--accent)" }}>
              {t("try_first")}
            </Link>
            <Link href="/setup" className="text-center text-white/55 underline-offset-4 hover:underline">
              {t("make_plan")} →
            </Link>
          </div>
        </div>

        <div className="order-1 flex flex-col items-center gap-5 lg:order-2">
          <button onClick={() => play("hero", welcomeClip(lang))} aria-label={t("welcome_tap")} className="relative grid place-items-center">
            <motion.span
              aria-hidden
              className="absolute rounded-full"
              style={{ width: "120%", height: "120%", background: "radial-gradient(circle, rgb(184 244 8 / .28), transparent 65%)" }}
              animate={{ scale: playing === "hero" ? [1, 1.15, 1] : [1, 1.05, 1] }}
              transition={{ duration: playing === "hero" ? 0.8 : 3, repeat: Infinity }}
            />
            <motion.span
              className="block h-32 w-32 rounded-full sm:h-56 sm:w-56"
              style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)", boxShadow: "0 0 80px rgb(184 244 8 / .35)" }}
              animate={{ scale: playing === "hero" ? [1, 1.06, 0.98, 1.04, 1] : 1 }}
              transition={{ duration: 0.9, repeat: playing === "hero" ? Infinity : 0 }}
              whileTap={{ scale: 0.95 }}
            />
          </button>
          <p className="flex items-center gap-2 text-base font-semibold text-white/75">
            <span className="text-[var(--accent)]">{playing === "hero" ? <SpeakerIcon /> : <PlayIcon />}</span>
            {t("welcome_tap")}
          </p>
          <p className="max-w-xs text-center text-white/45">{t("welcome_sample")}</p>
        </div>
      </section>

      {/* What anna does */}
      <section className="flex flex-col gap-6">
        <InViewTitle as="h2" className="t-title text-3xl sm:text-4xl" text={t("land_feat_title")} />
        <div className="grid gap-4 md:grid-cols-2">
          <Feature icon={<CameraIcon />} title={t("feat_count_t")} body={t("feat_count_b")}>
            <RepCounter t={t} />
          </Feature>
          <Feature icon={<MicIcon />} title={t("feat_ask_t")} body={t("feat_ask_b")}>
            <div className="flex w-full max-w-sm flex-col gap-2.5">
              <span className="self-end rounded-3xl rounded-tr-md bg-[var(--accent)] px-4 py-2.5 text-[15px] font-medium text-black">{t("talk_s1")}</span>
              <span className="flex items-start gap-2.5 self-start">
                <span aria-hidden className="mt-1 h-6 w-6 shrink-0 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)" }} />
                <span className="rounded-3xl rounded-tl-md bg-white/[.08] px-4 py-2.5 text-[15px]">{t("why_quick")}</span>
              </span>
            </div>
          </Feature>
          <Feature icon={<FoodIcon />} title={t("feat_food_t")} body={t("feat_food_b")}>
            <MealBars t={t} />
          </Feature>
          <Feature icon={<WaveIcon />} title={t("feat_talk_t")} body={t("feat_talk_b")} accent>
            <div className="flex flex-col items-center gap-5">
              <Wave />
              <button onClick={onTalk} className="flex items-center gap-2 rounded-full bg-black px-6 py-3 text-base font-semibold text-white">
                <WaveIcon width={18} height={18} className="text-[var(--accent)]" />
                {t("talk_open")}
              </button>
            </div>
          </Feature>
        </div>
      </section>

      {/* Languages */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <InViewTitle as="h2" className="t-title text-3xl sm:text-4xl" text={t("land_lang_title")} />
          <p className="t-body text-lg">{t("land_lang_sub")}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {CODES.map(code => {
            const on = playing === code;
            return (
              <button
                key={code}
                onClick={() => play(code, welcomeClip(code))}
                className="flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-left transition-colors"
                style={{ borderColor: on ? "var(--accent)" : "rgb(255 255 255 / .1)", background: on ? "var(--accent-subtle)" : "rgb(255 255 255 / .03)" }}
              >
                <span className="flex flex-col">
                  <span className="text-lg font-semibold">{LANGUAGES[code].label}</span>
                  <span className="text-xs text-white/45">{LANGUAGES[code].english}</span>
                </span>
                <span className="text-[var(--accent)]">{on ? <Bars /> : <PlayIcon width={16} height={16} />}</span>
              </button>
            );
          })}
        </div>
        <p className="min-h-7 text-center text-lg text-white/70" aria-live="polite">
          {playing && playing !== "hero" ? `“${ui(playing)("welcome_sample").replace(/^[“"]|[”"]$/g, "")}”` : ""}
        </p>
      </section>

      {/* How it works */}
      <section className="flex flex-col gap-6">
        <InViewTitle as="h2" className="t-title text-3xl sm:text-4xl" text={t("how_title")} />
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
      </section>

      {/* Call to action */}
      <section className="relative overflow-hidden rounded-[2rem] p-8 text-black sm:p-12" style={{ background: "var(--accent)" }}>
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-white/30 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-3">
            <h2 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{t("land_cta_title")}</h2>
            <p className="max-w-md text-lg text-black/70">{t("land_cta_body")}</p>
          </div>
          <Link href={tryHref} className="flex items-center justify-center gap-3 rounded-full bg-black px-8 py-4 text-lg font-semibold text-white">
            {t("try_first")}
            <ArrowIcon className="text-[var(--accent)]" />
          </Link>
        </div>
        <p className="relative mt-8 flex items-center gap-2 text-sm text-black/65">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          {t("privacy")}
        </p>
      </section>

      {/* Footer */}
      <footer className="-mt-8 flex flex-col gap-4 border-t border-white/10 pt-8 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-3 text-base font-semibold text-white/80">
          <Logo size={32} />
        </span>
        <span>{t("footer_made")}</span>
        <a href={REPO} target="_blank" rel="noreferrer" className="underline-offset-4 hover:text-white hover:underline">
          {t("footer_code")} ↗
        </a>
      </footer>
    </div>
  );
}

function Feature({ icon, title, body, children, accent = false }: { icon: ReactNode; title: string; body: string; children: ReactNode; accent?: boolean }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={`flex flex-col overflow-hidden rounded-[2rem] ${accent ? "text-black" : "bg-white/5"}`}
      style={accent ? { background: "var(--accent)" } : undefined}
    >
      <div className={`grid min-h-[220px] place-items-center p-6 ${accent ? "" : "bg-white/[.03]"}`}>{children}</div>
      <div className="flex flex-col gap-2 p-6 pt-5">
        <p className="flex items-center gap-2.5 text-xl font-semibold">
          <span className={accent ? "text-black" : "text-[var(--accent)]"}>{icon}</span>
          {title}
        </p>
        <p className={accent ? "text-black/70" : "t-body"}>{body}</p>
      </div>
    </motion.article>
  );
}

/** A big number counting squats up to 15, again and again, while the card is on screen. */
function RepCounter({ t }: { t: T }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const id = setInterval(() => setN(x => (x >= 15 ? 0 : x + 1)), 700);
    return () => clearInterval(id);
  }, [seen]);
  return (
    <div ref={ref} className="flex flex-col items-center gap-3">
      <div className="flex items-end gap-3">
        <motion.span
          key={n}
          initial={{ y: 10, opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-[88px] font-bold leading-none tabular-nums"
          style={{ color: "var(--accent)" }}
        >
          {n}
        </motion.span>
        <span className="pb-3 text-3xl font-bold text-white/70">/ 15</span>
      </div>
      <span className="t-small">{t("squats")}</span>
      <div className="h-2 w-48 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(n / 15) * 100}%`, background: "var(--accent)" }} />
      </div>
    </div>
  );
}

/** Protein by meal, as bars: what a logged day looks like. Example numbers. */
function MealBars({ t }: { t: T }) {
  const meals = [
    { k: "meal_breakfast", g: 14 },
    { k: "meal_lunch", g: 22 },
    { k: "meal_snack", g: 8 },
    { k: "meal_dinner", g: 18 },
  ] as const;
  return (
    <div className="flex h-44 w-full max-w-sm items-end gap-3">
      {meals.map(({ k, g }, i) => (
        <div key={k} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-sm font-bold tabular-nums">{g} g</span>
          <motion.span
            className="w-full origin-bottom rounded-xl"
            style={{ height: g * 5, background: i === 1 ? "var(--accent)" : "rgb(184 244 8 / .35)" }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: i * 0.1, ease: "easeOut" }}
          />
          <span className="max-w-full truncate text-xs text-white/55">{t(k)}</span>
        </div>
      ))}
    </div>
  );
}

function Wave() {
  return (
    <div className="flex h-24 items-center gap-1.5" aria-hidden>
      {Array.from({ length: 17 }, (_, i) => (
        <motion.span
          key={i}
          className="w-2 rounded-full bg-black"
          animate={{ height: [12, 20 + ((i * 37) % 60), 12] }}
          transition={{ duration: 0.9 + (i % 4) * 0.15, repeat: Infinity, delay: i * 0.05, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

function Bars() {
  return (
    <span className="flex h-4 items-end gap-0.5" aria-hidden>
      {[0, 1, 2].map(i => (
        <motion.span key={i} className="w-1 rounded-full bg-current" animate={{ height: [4, 16, 4] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  );
}
