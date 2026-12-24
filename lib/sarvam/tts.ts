import { sarvamJson } from "./client";
import type { LangCode } from "./languages";

// Bulbul: text-to-speech. The coach's voice.
export const TTS_MODEL = "bulbul:v4-flash";

export type TtsOptions = {
  text: string;
  lang: LangCode;
  speaker?: string;
  pace?: number; // 0.5–2.0
  model?: string;
};

type TtsResponse = { request_id: string | null; audios: string[] };

/** Returns MP3 audio bytes. */
export async function textToSpeech(opts: TtsOptions): Promise<Buffer> {
  const res = await sarvamJson<TtsResponse>("/text-to-speech", {
    text: opts.text,
    language_code: opts.lang,
    model: opts.model ?? TTS_MODEL,
    ...(opts.speaker ? { speaker: opts.speaker } : {}),
    pace: opts.pace ?? 1.0,
    output_audio_codec: "mp3",
  });
  return Buffer.from(res.audios.join(""), "base64");
}
