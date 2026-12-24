// Pre-renders every fixed coach line and rep count (1–MAX_COUNT) with Bulbul, so the coach
// speaks instantly during a set and spends no credits at runtime.
// Output: public/audio/<lang>/<voice>/<id>.mp3 and count-<n>.mp3. Skips files that exist.
// Run: npx tsx --env-file=.env.local scripts/gen-audio.ts [ta-IN|hi-IN|en-IN ...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LINES, MAX_COUNT, type LineId } from "../lib/coach/lines";
import { DEFAULT_VOICE } from "../lib/coach/voice-config";
import { textToSpeech } from "../lib/sarvam/tts";
import type { LangCode } from "../lib/sarvam/languages";

type Coach = Record<LineId, { mayura: string; anna: string; chosen: "mayura" | "anna" }>;

function linesFor(lang: LangCode): Record<string, string> {
  if (lang === "en-IN") return Object.fromEntries(Object.entries(LINES).map(([id, l]) => [id, l.en]));
  const coach = JSON.parse(readFileSync(`i18n/coach.${lang}.json`, "utf8")) as Coach;
  return Object.fromEntries(Object.entries(coach).map(([id, l]) => [id, l[l.chosen]]));
}

async function main() {
  const langs = (process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DEFAULT_VOICE)) as LangCode[];
  for (const lang of langs) {
    const voice = DEFAULT_VOICE[lang];
    const dir = `public/audio/${lang}/${voice}`;
    mkdirSync(dir, { recursive: true });
    const jobs: { file: string; text: string; pace: number }[] = [
      ...Object.entries(linesFor(lang)).map(([id, text]) => ({ file: `${dir}/${id}.mp3`, text, pace: 1.05 })),
      ...Array.from({ length: MAX_COUNT }, (_, i) => ({ file: `${dir}/count-${i + 1}.mp3`, text: String(i + 1), pace: 1.15 })),
    ].filter(j => !existsSync(j.file));
    console.log(`${lang} / ${voice}: ${jobs.length} clips to render`);
    let failed = 0;
    for (let i = 0; i < jobs.length; i += 3) {
      await Promise.all(
        jobs.slice(i, i + 3).map(async j => {
          try {
            writeFileSync(j.file, await textToSpeech({ text: j.text, lang, speaker: voice, pace: j.pace }));
          } catch (e) {
            failed++;
            console.log(`  ❌ ${j.file}: ${(e as Error).message}`);
          }
        }),
      );
    }
    console.log(`  done${failed ? `, ${failed} failed` : ""}`);
  }
}

main();
