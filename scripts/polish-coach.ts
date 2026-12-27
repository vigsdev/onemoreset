// Second pass over anna's spoken lines in i18n/coach.<lang>.json: Sarvam 105B checks each chosen line
// against the English for meaning and for the respectful "you" (the users are often elders).
// Lines it changes lose their audio clip, so gen-audio.ts renders them again.
// Run: npx tsx --env-file=.env.local scripts/polish-coach.ts bn-IN mr-IN
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { DEFAULT_VOICE } from "../lib/coach/voice-config";
import { chat, CHAT_SMART } from "../lib/sarvam/chat";
import type { LangCode } from "../lib/sarvam/languages";
import { TARGETS } from "./polish-ui";

type Line = { en: string; mayura: string; anna: string; chosen: "mayura" | "anna" };
type Code = keyof typeof TARGETS;

async function polish(code: Code) {
  const t = TARGETS[code];
  const file = `i18n/coach.${code}.json`;
  const lines = JSON.parse(readFileSync(file, "utf8")) as Record<string, Line>;
  const ids = Object.keys(lines);
  const numbered = ids.map((id, i) => `${i + 1}. EN: ${lines[id].en}\n   NOW: ${lines[id][lines[id].chosen]}`).join("\n");
  const text = await chat({
    model: CHAT_SMART,
    reasoningEffort: "none",
    temperature: 0.2,
    maxTokens: 8000,
    messages: [
      {
        role: "system",
        content:
          `You are a native ${t.name} speaker checking what a home workout coach says out loud. The coach is ${t.coach}, ` +
          `warm and encouraging, talking to parents and elders. Each item has the English and the current ${t.name} line. ` +
          `Fix it if the meaning differs from the English (for example "thirty-second check" means a check that lasts 30 seconds, not the 32nd check), ` +
          `or if it does not use the respectful form (${t.you}) everywhere. Keep it short and spoken, as people talk; ` +
          `workout words like squats, set, plan may stay. If the line is already right, return it unchanged. ` +
          `Output exactly one numbered line per item: the number, a dot, then the ${t.name} line only.`,
      },
      { role: "user", content: numbered },
    ],
  });
  const got: Record<number, string> = {};
  for (const l of text.split("\n")) {
    const m = l.match(/^\s*(\d+)[.)]\s*(.+)$/);
    if (m) got[Number(m[1])] = m[2].replace(/^(NOW|FIXED|OUT):\s*/i, "").trim();
  }
  const dir = `public/audio/${code}/${DEFAULT_VOICE[code as LangCode]}`;
  let changed = 0;
  ids.forEach((id, i) => {
    const v = got[i + 1];
    const now = lines[id][lines[id].chosen];
    if (!v || v === now) return;
    lines[id] = { ...lines[id], anna: v, chosen: "anna" };
    changed++;
    if (existsSync(`${dir}/${id}.mp3`)) rmSync(`${dir}/${id}.mp3`);
  });
  writeFileSync(file, JSON.stringify(lines, null, 2) + "\n");
  console.log(`${t.name}: ${changed} of ${ids.length} lines changed (${Object.keys(got).length} returned)`);
}

async function main() {
  const want = process.argv.slice(2) as Code[];
  for (const code of want) await polish(code);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
