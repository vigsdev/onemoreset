"use client";

import { useEffect, useState } from "react";
import type { ui } from "@/lib/i18n/ui";
import { Logo } from "./logo";

type T = ReturnType<typeof ui>;
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "oms:install-dismissed";
const AGAIN_AFTER_MS = 3 * 86_400_000;

/**
 * "Add OMS to your home screen". Android and desktop Chrome get the browser's own install prompt;
 * iPhone Safari has no prompt, so it gets the two steps instead. Hidden once installed, and for 3 days after "Not now".
 */
export function InstallBanner({ t }: { t: T }) {
  const [mode, setMode] = useState<"prompt" | "ios" | null>(null);
  const [evt, setEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    if (installed || Date.now() - dismissed < AGAIN_AFTER_MS) return;

    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
    let id: ReturnType<typeof setTimeout> | undefined;
    // Safari only: other iPhone browsers can't add to the home screen the same way.
    if (ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) id = setTimeout(() => setMode("ios"), 1500);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode(null);
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(id);
      removeEventListener("beforeinstallprompt", onPrompt);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!mode) return null;
  const close = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setMode(null);
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-lg items-center gap-4 rounded-3xl border border-white/10 bg-[#0e0e0e]/95 p-4 shadow-2xl backdrop-blur-md sm:bottom-6"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
    >
      <Logo size={44} name={false} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t("install_title")}</p>
        {mode === "ios" ? (
          <p className="text-sm text-white/60">
            {t("install_ios_1")}{" "}
            <svg className="inline -mt-1" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
              <path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </svg>{" "}
            {t("install_ios_2")}
          </p>
        ) : (
          <p className="text-sm text-white/60">{t("install_body")}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {mode === "prompt" && evt && (
          <button
            onClick={async () => {
              await evt.prompt();
              const { outcome } = await evt.userChoice;
              if (outcome === "accepted") setMode(null);
              else close();
            }}
            className="rounded-full px-4 py-2 font-semibold text-black"
            style={{ background: "var(--accent)" }}
          >
            {t("install_btn")}
          </button>
        )}
        <button onClick={close} className="px-2 py-1 text-sm text-white/45 hover:text-white/70">
          {t("not_now")}
        </button>
      </div>
    </div>
  );
}
