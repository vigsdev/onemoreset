"use client";

import { useEffect, useRef, useState } from "react";
import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";

const CODES = Object.keys(LANGUAGES) as LangCode[];

/** Language menu for the nav bar: the current language as a pill, all of them in a list. */
export function LangPicker({ value, onChange }: { value: string; onChange: (l: LangCode) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = LANGUAGES[value as LangCode] ?? LANGUAGES["en-IN"];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${current.english}`}
        onClick={() => setOpen(o => !o)}
        className="flex h-10 items-center gap-2 rounded-full bg-white/10 pl-3.5 pr-3 text-sm font-semibold hover:bg-white/15"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="text-[var(--accent)]">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
        {current.label}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Language · மொழி · भाषा"
          className="absolute right-0 top-12 z-50 grid w-[min(22rem,calc(100vw-2rem))] grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#111] p-2 shadow-2xl"
        >
          {CODES.map(code => {
            const on = code === value;
            return (
              <li key={code} role="option" aria-selected={on}>
                <button
                  type="button"
                  onClick={() => (onChange(code), setOpen(false))}
                  className={`flex w-full flex-col items-start rounded-xl px-3 py-2 text-left ${on ? "" : "hover:bg-white/10"}`}
                  style={on ? { background: "var(--accent)", color: "#000" } : undefined}
                >
                  <span className="text-base font-semibold">{LANGUAGES[code].label}</span>
                  <span className={`text-xs ${on ? "text-black/60" : "text-white/45"}`}>{LANGUAGES[code].english}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
