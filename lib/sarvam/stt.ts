import { sarvamForm } from "./client";
import type { LangCode } from "./languages";

// Saaras: speech-to-text. Voice commands and spoken meal logging.
export const STT_MODEL = "saaras:v4";

export type SttMode = "transcribe" | "translate" | "verbatim" | "translit" | "codemix";

export type SttResult = {
  request_id: string | null;
  transcript: string;
  language_code: string | null;
  language_probability?: number;
};

export async function speechToText(opts: {
  audio: Blob;
  filename?: string;
  lang?: LangCode | "unknown";
  mode?: SttMode;
  keyterms?: string[];
}): Promise<SttResult> {
  const form = new FormData();
  form.append("file", opts.audio, opts.filename ?? "clip.webm");
  form.append("model", STT_MODEL);
  form.append("mode", opts.mode ?? "transcribe");
  form.append("language_code", opts.lang ?? "unknown");
  if (opts.keyterms?.length) form.append("keyterms", JSON.stringify(opts.keyterms.slice(0, 50)));
  return sarvamForm<SttResult>("/speech-to-text", form);
}
