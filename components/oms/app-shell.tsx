"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { createContext, use, useContext, useRef, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import { NavBar } from "./nav";
import { LangPicker } from "./lang-picker";
import { InstallBanner } from "./install-banner";
import { ChartIcon, FoodIcon, HomeIcon, UserIcon, WaveIcon } from "./icons";
import { Talk, silentWav } from "./talk";
import { loadProgress, saveLang } from "@/lib/progress/store";
import { summary, type Progress } from "@/lib/progress/plan";
import { ui, type UiKey } from "@/lib/i18n/ui";
import type { LangCode } from "@/lib/sarvam/languages";

type T = ReturnType<typeof ui>;
export type Shell = {
  progress: Progress;
  refresh: () => void;
  /** The language they picked (setup, the menu or their last workout), if any. */
  picked: string | undefined;
  /** Language for text and anna's voice: what they picked, else English. */
  lang: LangCode;
  t: T;
  now: Date;
  openTalk: () => void;
};

const ShellContext = createContext<Shell | null>(null);
export function useShell() {
  const s = useContext(ShellContext);
  if (!s) throw new Error("useShell outside AppShell");
  return s;
}

/** A first visit with nothing saved yet: the landing page instead of the app. */
export const isNewVisitor = (p: Progress) => !p.profile && !p.challenge && p.workouts.length === 0 && (p.meals ?? []).length === 0;

/**
 * Every app screen: the top bar, the page, the tab bar at the bottom and the orb that opens
 * "talk to anna" from anywhere. `tabs={false}` for the landing page.
 */
export function AppShell({ children, tabs = true }: { children: ReactNode; tabs?: boolean | "auto" }) {
  // Progress lives in localStorage, outside React. Next keeps visited pages mounted (Activity), so start fresh
  // on each new visit: otherwise coming back from a workout shows the numbers from before it.
  const { bfcacheId } = useRouter();
  return (
    <ShellScreen key={bfcacheId} tabs={tabs}>
      {children}
    </ShellScreen>
  );
}

function ShellScreen({ children, tabs }: { children: ReactNode; tabs: boolean | "auto" }) {
  use(browser("Progress is stored in localStorage."));
  const [now] = useState(() => new Date());
  const [progress, setProgress] = useState(() => loadProgress());
  const [talking, setTalking] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const refresh = () => setProgress(loadProgress());
  const picked = progress.lang ?? progress.profile?.lang ?? progress.workouts.at(-1)?.lang;
  const lang = (picked ?? "en-IN") as LangCode;
  const t = ui(lang);
  const streak = progress.challenge ? summary(progress, now, progress.challenge.exercise).streak : 0;
  const showTabs = tabs === "auto" ? !isNewVisitor(progress) : tabs;

  const openTalk = () => {
    // Inside the tap: play a moment of silence so the browser lets anna's answers play later.
    if (!player.current) {
      const a = new Audio(silentWav());
      a.play().catch(() => {});
      player.current = a;
    }
    setTalking(true);
  };

  const shell: Shell = { progress, refresh, picked, lang, t, now, openTalk };
  const name = progress.profile?.name?.trim();

  return (
    <ShellContext value={shell}>
      <NavBar
        right={
          <>
            <LangPicker value={lang} onChange={l => (saveLang(l), refresh())} />
            {streak > 0 && <span className="whitespace-nowrap rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">{t("streak", { n: streak })}</span>}
            {name && (
              <Link href="/me" aria-label={t("tab_me")} className="grid h-10 w-10 place-items-center rounded-full font-bold text-black" style={{ background: "var(--accent)" }}>
                {name.charAt(0).toUpperCase()}
              </Link>
            )}
          </>
        }
      />
      <InstallBanner t={t} />
      <div className="flex flex-1 flex-col pb-32">{children}</div>
      <BottomBar t={t} tabs={showTabs} onTalk={openTalk} />
      {talking && <Talk t={t} lang={lang} player={player} onClose={() => (setTalking(false), refresh())} onChange={refresh} />}
    </ShellContext>
  );
}

const TABS: { href: string; key: UiKey; icon: typeof HomeIcon }[] = [
  { href: "/", key: "tab_today", icon: HomeIcon },
  { href: "/progress", key: "tab_progress", icon: ChartIcon },
  { href: "/food", key: "tab_food", icon: FoodIcon },
  { href: "/me", key: "tab_me", icon: UserIcon },
];

function BottomBar({ t, tabs, onTalk }: { t: T; tabs: boolean; onTalk: () => void }) {
  const path = usePathname();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-2 px-3 pb-[max(14px,env(safe-area-inset-bottom))] sm:gap-3">
      {tabs && (
        <nav aria-label="OneMoreSet" className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/10 bg-[#121212]/90 p-1.5 shadow-2xl shadow-black backdrop-blur-xl">
          {TABS.map(({ href, key, icon: Icon }) => {
            const on = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors ${on ? "px-4 text-black" : "w-12 text-white/60 hover:text-white sm:w-auto sm:px-4"}`}
                style={on ? { background: "var(--accent)" } : undefined}
              >
                <Icon width={22} height={22} />
                <span className={on ? "" : "sr-only sm:not-sr-only"}>{t(key)}</span>
              </Link>
            );
          })}
        </nav>
      )}
      <motion.button
        onClick={onTalk}
        aria-label={t("talk_open")}
        whileTap={{ scale: 0.92 }}
        className={`pointer-events-auto flex h-[60px] items-center gap-2 rounded-full text-black shadow-[0_0_40px_rgb(184_244_8/.35)] ${tabs ? "w-[60px] shrink-0 justify-center" : "ml-auto px-6 text-base font-semibold"}`}
        style={{ background: "radial-gradient(circle at 30% 30%, #efffb8, var(--accent) 60%)" }}
      >
        <WaveIcon width={26} height={26} strokeWidth={2.4} />
        {!tabs && t("talk_open")}
      </motion.button>
    </div>
  );
}
