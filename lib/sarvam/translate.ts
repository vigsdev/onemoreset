import { sarvamJson } from "./client";
import type { LangCode } from "./languages";

// Mayura / Sarvam Translate: translate, transliterate, detect language.

export async function translate(opts: {
  input: string;
  from?: LangCode | "auto";
  to: LangCode;
  mode?: "formal" | "modern-colloquial" | "classic-colloquial" | "code-mixed";
  model?: "mayura:v1" | "sarvam-translate:v1";
}): Promise<string> {
  const res = await sarvamJson<{ translated_text: string }>("/translate", {
    input: opts.input,
    source_language_code: opts.from ?? "en-IN",
    target_language_code: opts.to,
    model: opts.model ?? "mayura:v1",
    mode: opts.mode ?? "modern-colloquial",
  });
  return res.translated_text;
}

export async function transliterate(opts: {
  input: string;
  from?: LangCode | "auto";
  to: LangCode;
}): Promise<string> {
  const res = await sarvamJson<{ transliterated_text: string }>("/transliterate", {
    input: opts.input,
    source_language_code: opts.from ?? "auto",
    target_language_code: opts.to,
  });
  return res.transliterated_text;
}

export async function detectLanguage(input: string) {
  return sarvamJson<{ language_code: string | null; script_code: string | null }>("/text-lid", {
    input,
  });
}
