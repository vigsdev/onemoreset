"use client";

import { useEffect, useState } from "react";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;
type State = "loading" | "no" | "ios" | "denied" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

const post = (body: unknown, method = "POST") =>
  fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Me page card: turn Anna's morning check-in notification on or off, and send a test. */
export function ReminderCard({ t, lang }: { t: T; lang: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const ua = navigator.userAgent;
      const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
      const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      let next: State;
      if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = ios && !installed ? "ios" : "no";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const sub = await reg.pushManager.getSubscription();
        next = sub ? "on" : "off";
        // Keep the reminder's language in step with the app.
        if (sub) post({ sub: sub.toJSON(), lang }).catch(() => {});
      }
      if (live) setState(next);
    })().catch(() => live && setState("no"));
    return () => {
      live = false;
    };
  }, [lang]);

  async function turnOn() {
    setBusy(true);
    setNote(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      const res = await post({ sub: sub.toJSON(), lang });
      if (!res.ok) throw new Error();
      setState("on");
    } catch {
      setNote(t("remind_fail"));
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote(null);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) {
        await post({ endpoint: sub.endpoint }, "DELETE").catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setNote(null);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      const res = sub && (await post({ sub: sub.toJSON(), lang, test: true }));
      if (!res || !res.ok) setNote(t("remind_fail"));
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  const message = state === "ios" ? t("remind_ios") : state === "denied" ? t("remind_denied") : state === "no" ? t("remind_no") : state === "on" ? t("remind_is_on") : t("remind_sub");

  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-white/5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
      <div className="flex items-start gap-3">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-1 shrink-0 text-[var(--accent)]" aria-hidden>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        <div>
          <p className="t-title text-lg">{t("remind_title")}</p>
          <p className="t-small mt-1">{message}</p>
          {note && <p className="mt-1 text-sm text-[#ffb4a8]" role="status">{note}</p>}
        </div>
      </div>
      {(state === "off" || state === "on") && (
        <div className="flex flex-wrap gap-2.5">
          {state === "on" && (
            <button onClick={test} disabled={busy} className="rounded-full bg-white/10 px-5 py-3 font-semibold hover:bg-white/15 disabled:opacity-50">
              {t("remind_test")}
            </button>
          )}
          <button
            onClick={state === "on" ? turnOff : turnOn}
            disabled={busy}
            className={`rounded-full px-6 py-3 font-semibold disabled:opacity-50 ${state === "on" ? "text-white/60 hover:text-white" : "text-black"}`}
            style={state === "on" ? undefined : { background: "var(--accent)" }}
          >
            {state === "on" ? t("remind_turn_off") : t("remind_turn_on")}
          </button>
        </div>
      )}
    </section>
  );
}
