"use client";

import { LANGUAGES, type LangCode } from "@/lib/sarvam/languages";

const SHORT: Record<LangCode, string> = { "ta-IN": "த", "hi-IN": "हि", "te-IN": "తె", "kn-IN": "ಕ", "ml-IN": "മ", "en-IN": "En" };

/** Language switch for the nav bar. Short labels on phones, full names on wider screens. */
export function LangPicker({ value, onChange }: { value: string; onChange: (l: LangCode) => void }) {
  return (
    <div role="radiogroup" aria-label="Language · மொழி · भाषा · భాష · ಭಾಷೆ · ഭാഷ" className="flex rounded-full bg-white/10 p-1 text-sm font-semibold">
      {(Object.keys(LANGUAGES) as LangCode[]).map(code => {
        const on = code === value;
        return (
          <button
            key={code}
            role="radio"
            aria-checked={on}
            aria-label={LANGUAGES[code].english}
            onClick={() => onChange(code)}
            className="rounded-full px-2.5 py-1.5 transition-colors md:px-3"
            style={on ? { background: "var(--accent)", color: "#000" } : { color: "rgb(255 255 255 / .65)" }}
          >
            <span className="md:hidden">{SHORT[code]}</span>
            <span className="hidden md:inline">{LANGUAGES[code].label}</span>
          </button>
        );
      })}
    </div>
  );
}
