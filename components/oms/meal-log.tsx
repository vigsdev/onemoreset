"use client";

import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { CameraIcon, MicIcon } from "./icons";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { LabelRead } from "@/lib/meal/label";

type ScanResult = ({ kind: "label" } & LabelRead) | { kind: "plate"; dishes: string; items: MealItem[]; ms: number } | { error: string };
import { mealForHour } from "@/lib/meal/types";
import { useVoiceReply } from "@/lib/coach/use-voice-reply";
import { totals, type MealItem, type MealResult } from "@/lib/meal/types";
import { dayKey } from "@/lib/progress/plan";
import { saveMeal } from "@/lib/progress/store";
import { ui, type UiKey } from "@/lib/i18n/ui";

const UNITS = ["piece", "bowl", "glass", "cup", "plate", "tbsp", "serving"] as const;

type Step = "idle" | "listening" | "thinking" | "scanning" | "label" | "review" | "error";

const SERVINGS = [0.5, 1, 2, 3];
const GRAMS = [50, 100, 150, 200];

/** Phone photos are big; 1600 px is plenty to read a label and uploads fast. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.85));
}


/** Bottom sheet: say what you ate, check the items, save. */
export function MealLog({ lang, onClose, onSaved, autoListen = false }: { lang: string; onClose: () => void; onSaved: () => void; autoListen?: boolean }) {
  const mic = useVoiceReply();
  const [step, setStep] = useState<Step>("idle");
  const [result, setResult] = useState<MealResult | null>(null);
  const [items, setItems] = useState<MealItem[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState("");
  const [label, setLabel] = useState<LabelRead | null>(null);
  const [amount, setAmount] = useState(1);
  const [fromLabel, setFromLabel] = useState(false);
  const [fromPlate, setFromPlate] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const t = ui(lang);
  /** "2 bowl" → "2 கிண்ணம்"; units we don't know stay as the model wrote them. */
  const unit = (u: string, q: number) => {
    const k = UNITS.find(x => x === u || `${x}s` === u || (x === "glass" && u === "tumbler"));
    if (!k) return `${q} ${u}`;
    const w = t(`unit_${k}` as UiKey);
    return lang === "en-IN" && q > 1 ? `${q} ${w}s` : `${q} ${w}`.trim();
  };

  async function send(body: FormData) {
    setStep("thinking");
    body.append("lang", lang);
    body.append("hour", String(new Date().getHours()));
    try {
      const res = await fetch("/api/meal", { method: "POST", body });
      const r = (await res.json()) as MealResult & { error?: string };
      if (!res.ok && !r.items) throw new Error(r.error ?? "failed");
      setResult(r);
      setItems(r.items);
      if (!r.items.length) {
        setError(r.transcript ? t("meal_no_food", { t: r.transcript }) : t("meal_not_caught"));
        setStep("error");
      } else setStep("review");
    } catch {
      setError(t("meal_offline"));
      setStep("error");
    }
  }

  async function speak() {
    setError("");
    setStep("listening");
    const clip = await mic.listen({ maxMs: 20_000, endSilenceMs: 1500, startTimeoutMs: 8000 });
    mic.done();
    if (!clip) {
      setError(mic.available ? t("meal_silence") : t("meal_mic_off"));
      setStep("error");
      return;
    }
    const f = new FormData();
    f.append("audio", clip, "meal.webm");
    send(f);
  }

  function sendTyped() {
    if (!typed.trim()) return;
    const f = new FormData();
    f.append("text", typed.trim());
    send(f);
  }

  async function scan(file: File | undefined) {
    if (!file) return;
    setError("");
    setLabel(null);
    setStep("scanning");
    try {
      const img = await shrink(file);
      setPhoto(old => (old && URL.revokeObjectURL(old), URL.createObjectURL(img)));
      const f = new FormData();
      f.append("image", img, "food.jpg");
      f.append("lang", lang);
      f.append("hour", String(new Date().getHours()));
      const res = await fetch("/api/scan", { method: "POST", body: f });
      const r = (await res.json()) as ScanResult;
      if (!res.ok || "error" in r) throw new Error("error" in r ? r.error : "failed");
      if (r.kind === "plate") {
        // A plate goes straight to the list: each dish is an estimate the user can remove.
        setItems(prev => [...prev, ...r.items]);
        setResult(old => old ?? { transcript: "", items: [], note: "", ms: { stt: 0, parse: 0, transliterate: 0 } });
        setFromPlate(true);
        setStep("review");
        return;
      }
      setLabel(r);
      setAmount(r.per === "serving" ? 1 : 100);
      setStep("label");
    } catch {
      setError(t("label_fail"));
      setStep("error");
    }
  }

  function addLabel() {
    if (!label) return;
    const k = label.per === "serving" ? amount : amount / 100;
    const name = label.product || t("label_product");
    const item: MealItem = {
      name,
      native: name,
      quantity: amount,
      unit: label.per === "serving" ? "serving" : "g",
      kcal: Math.round(label.kcal * k),
      protein: Math.round(label.protein * k * 10) / 10,
      meal: mealForHour(new Date().getHours()),
      daysAgo: 0,
    };
    setItems(prev => [...prev, item]);
    setResult(r => r ?? { transcript: "", items: [], note: "", ms: { stt: 0, parse: 0, transliterate: 0 } });
    setFromLabel(true);
    setStep("review");
  }

  function save() {
    const now = new Date();
    // One record per meal and day ("idli this morning, chapati last night" → two records).
    const groups = new Map<string, MealItem[]>();
    for (const it of items) groups.set(`${it.meal}|${it.daysAgo}`, [...(groups.get(`${it.meal}|${it.daysAgo}`) ?? []), it]);
    for (const [key, group] of groups) {
      const [meal, daysAgo] = key.split("|");
      saveMeal({
        at: now.toISOString(),
        day: dayKey(new Date(now.getTime() - Number(daysAgo) * 86_400_000)),
        meal: meal as MealItem["meal"],
        items: group,
        transcript: result?.transcript ?? "",
        lang,
      });
    }
    onSaved();
  }

  // Hands-off (after a workout): the mic opens as soon as the sheet does.
  const autoDone = useRef(false);
  useEffect(() => {
    if (!autoListen) return;
    const id = setTimeout(() => {
      if (autoDone.current) return;
      autoDone.current = true;
      void speak();
    }, 300);
    return () => clearTimeout(id);
  });

  const sum = totals(items);
  const listening = step === "listening";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("meal_dialog")}
        onClick={e => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-t-[30px] bg-[#0e0e0e] px-6 pb-8 pt-3"
      >
        <span aria-hidden className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />

        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => (scan(e.target.files?.[0]), (e.target.value = ""))} />

        {step === "scanning" && (
          <div className="flex flex-col items-center gap-4 py-6">
            {/* A local blob of the user's own photo: next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo && <img src={photo} alt="" className="max-h-64 rounded-2xl opacity-60" />}
            <TextShimmer as="p" className="text-lg font-semibold">{t("label_reading")}</TextShimmer>
          </div>
        )}

        {step === "label" && label && (
          <>
            <p className="t-label" style={{ color: "var(--accent)" }}>{t("label_from")}</p>
            {/* The wrapper takes the photo's exact size, so the box lines up. shrink-0: the sheet must not squeeze it. */}
            <div className="relative mx-auto w-fit max-w-full shrink-0 overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt={t("label_photo")} className="block max-h-[42vh] w-auto max-w-full" />
              {label.box && (
                <motion.span
                  aria-hidden
                  initial={{ opacity: 0, scale: 1.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.2 }}
                  className="absolute rounded-lg border-[3px] border-[var(--accent)]"
                  style={{
                    left: `calc(${label.box[0] * 100}% - 8px)`,
                    top: `calc(${label.box[1] * 100}% - 6px)`,
                    width: `calc(${(label.box[2] - label.box[0]) * 100}% + 16px)`,
                    height: `calc(${(label.box[3] - label.box[1]) * 100}% + 12px)`,
                    boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.35), 0 0 24px rgb(184 244 8 / 0.7)",
                  }}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="t-title">{label.product || t("label_product")}</p>
              <p className="t-body">
                {label.per === "serving"
                  ? t(label.servingG ? "label_line_serving" : "label_line_serving_nog", { p: label.protein, k: label.kcal, g: label.servingG ?? "" })
                  : t("label_line_100", { p: label.protein, k: label.kcal })}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="t-label">{t("label_how_much")}</p>
              <div className="flex flex-wrap gap-2">
                {(label.per === "serving" ? SERVINGS : GRAMS).map(n => (
                  <button
                    key={n}
                    onClick={() => setAmount(n)}
                    className="min-w-16 rounded-full border-2 px-4 py-2 font-semibold"
                    style={{ borderColor: amount === n ? "var(--accent)" : "rgb(255 255 255 / .15)", background: amount === n ? "var(--accent-subtle)" : "transparent" }}
                  >
                    {label.per === "serving" ? `${n === 0.5 ? "½" : n} ${t("unit_serving")}` : `${n} g`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-2xl px-5 py-4" style={{ background: "var(--accent-subtle)" }}>
              <span className="text-sm" style={{ color: "var(--accent-strong)" }}>{t("protein")}</span>
              <span className="t-display text-4xl">
                {Math.round(label.protein * (label.per === "serving" ? amount : amount / 100) * 10) / 10} g
              </span>
            </div>
            <div className="flex gap-3">
              <button onClick={() => fileRef.current?.click()} className="flex h-14 items-center gap-2 rounded-2xl bg-white/10 px-5 font-semibold">
                <CameraIcon className="text-[var(--accent)]" />
                {t("label_retake")}
              </button>
              <button onClick={addLabel} className="h-14 flex-1 rounded-2xl text-lg font-semibold text-black" style={{ background: "var(--accent)" }}>
                {t("label_add")}
              </button>
            </div>
          </>
        )}

        {step !== "review" && step !== "label" && step !== "scanning" && (
          <>
            <div className="flex flex-col gap-2 text-center">
              <p className="t-heading">{t("meal_ask")}</p>
              <p className="text-white/50">{t("meal_example")}</p>
            </div>

            <button
              onClick={listening ? mic.stop : speak}
              disabled={step === "thinking"}
              aria-label={listening ? t("meal_done_talking") : t("meal_talk")}
              className="relative mx-auto flex h-32 w-32 items-center justify-center rounded-full text-black transition-transform disabled:opacity-60"
              style={{
                background: "radial-gradient(circle at 35% 35%, #efffb8, var(--accent) 55%, #5f7e00)",
                boxShadow: `0 0 ${30 + mic.level * 60}px rgb(184 244 8 / ${0.35 + mic.level * 0.4})`,
                transform: `scale(${1 + mic.level * 0.12})`,
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <p className="text-center text-lg font-semibold" style={{ color: listening ? "var(--accent)" : undefined }} aria-live="polite">
              {step === "idle" && t("meal_idle")}
              {listening && t("meal_listening")}
              {step === "thinking" && <TextShimmer>{t("meal_thinking")}</TextShimmer>}
              {step === "error" && error}
            </p>

            <form
              onSubmit={e => (e.preventDefault(), sendTyped())}
              className="flex gap-2"
            >
              <label className="sr-only" htmlFor="meal-typed">{t("meal_type")}</label>
              <input
                id="meal-typed"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                placeholder={t("meal_type")}
                className="h-12 flex-1 rounded-2xl bg-white/5 px-4 outline-none placeholder:text-white/35 focus:ring-2 focus:ring-[var(--accent)]"
              />
              <button type="submit" disabled={!typed.trim() || step === "thinking"} className="h-12 rounded-2xl bg-white/10 px-5 font-semibold disabled:opacity-40">
                {t("meal_add")}
              </button>
            </form>

            <button
              onClick={() => fileRef.current?.click()}
              disabled={step === "thinking" || listening}
              className="flex h-14 items-center justify-center gap-3 rounded-2xl border border-white/15 font-semibold hover:bg-white/5 disabled:opacity-40"
            >
              <CameraIcon width={22} height={22} className="text-[var(--accent)]" />
              {t("label_scan")}
            </button>
          </>
        )}

        {step === "review" && (
          <>
            <div className="flex flex-col gap-1">
              <p className="t-label">
                {result?.transcript ? t("meal_you_said") : fromPlate ? t("plate_from") : fromLabel ? t("label_from") : t("meal_you_said")}
              </p>
              {result?.transcript ? <p className="t-title">“{result.transcript}”</p> : null}
            </div>
            {fromPlate && photo && !result?.transcript && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={t("plate_photo")} className="max-h-40 w-fit max-w-full shrink-0 rounded-2xl object-cover" />
            )}
            <ul className="flex flex-col gap-2">
              {items.map((it, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="line-clamp-2 text-base font-semibold">
                      {it.native}
                      {lang === "en-IN" && it.native !== it.name && <span className="font-normal text-white/50"> · {it.name}</span>}
                    </span>
                    <span className="t-small">
                      {unit(it.unit, it.quantity)} · {t(`meal_${it.meal}`)}
                      {it.daysAgo ? ` · ${t("meal_yesterday")}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="flex flex-col items-end">
                      <span className="whitespace-nowrap font-semibold tabular-nums" style={{ color: "var(--accent-strong)" }}>{it.protein} g</span>
                      <span className="t-small whitespace-nowrap">{t("kcal_n", { n: it.kcal })}</span>
                    </span>
                    <button
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                      aria-label={t("meal_remove", { name: it.native })}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-white/10"
                    >
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between rounded-2xl px-5 py-4" style={{ background: "var(--accent-subtle)" }}>
              <span className="flex flex-col">
                <span className="text-sm" style={{ color: "var(--accent-strong)" }}>{t("protein")}</span>
                <span className="text-4xl font-bold tabular-nums">{sum.protein} g</span>
              </span>
              <span className="flex flex-col items-end">
                <span className="t-small">{t("calories")}</span>
                <span className="text-2xl font-bold tabular-nums">~{sum.kcal}</span>
              </span>
            </div>
            {result?.transcript || fromPlate ? <p className="t-small">{t("meal_estimate")}</p> : null}
            <div className="flex gap-3">
              <button
                onClick={() => (setStep("idle"), setItems([]), setResult(null), setFromLabel(false), setFromPlate(false))}
                aria-label={t("meal_again")}
                className="flex h-14 shrink-0 items-center gap-2 rounded-2xl bg-white/10 px-5 font-semibold"
              >
                <MicIcon className="text-[var(--accent)]" />
                {/* Icon only on phones, so Save keeps its room. */}
                <span className="hidden sm:inline">{t("meal_again")}</span>
              </button>
              <button
                onClick={save}
                disabled={!items.length}
                className="h-14 flex-1 whitespace-nowrap rounded-2xl text-lg font-semibold text-black disabled:opacity-40"
                style={{ background: "var(--accent)" }}
              >
                {t("save")}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
