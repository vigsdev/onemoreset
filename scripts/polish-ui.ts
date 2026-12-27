// Second pass over the Sarvam Translate drafts in i18n/ui.<lang>.json: Sarvam 105B fixes what a
// literal translation gets wrong for this app — the respectful "you" (elders use it), anna as a man
// (the coach is an older brother, not "Anna" the name), and short everyday wording for buttons.
// Keeps the draft when the rewrite drops or renames a {placeholder}. Saves the drafts to notes/.
// Run once after gen-langs: npx tsx --env-file=.env.local scripts/polish-ui.ts [te-IN kn-IN ml-IN]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { UI_EN, type UiKey } from "../lib/i18n/ui";
import { chat, CHAT_SMART } from "../lib/sarvam/chat";

export const TARGETS = {
  "te-IN": { name: "Telugu", coach: "అన్న (he, an older brother; verbs masculine: లెక్కపెడతాడు, చూస్తున్నాడు)", you: "మీరు / మీ / చేయండి, never నువ్వు / నీ / చెయ్యి" },
  "kn-IN": { name: "Kannada", coach: "ಅಣ್ಣ (he, an older brother; verbs masculine: ಎಣಿಸ್ತಾನೆ, ನೋಡ್ತಿದ್ದಾನೆ), never ಅನ್ನಾ", you: "ನೀವು / ನಿಮ್ಮ / ಮಾಡಿ, never ನೀನು / ನಿನ್ನ / ಮಾಡು" },
  "ml-IN": { name: "Malayalam", coach: "ചേട്ടൻ (he, an older brother)", you: "നിങ്ങൾ / നിങ്ങളുടെ / ചെയ്യൂ, never നീ / നിന്റെ / നിനക്ക്" },
  "bn-IN": { name: "Bengali", coach: "দাদা (he, an older brother)", you: "আপনি / আপনার / করুন, never তুমি / তোমার / তুই / কর" },
  "mr-IN": { name: "Marathi", coach: "दादा (he, an older brother; verbs masculine)", you: "तुम्ही / तुमचे / करा, never तू / तुझे / कर" },
  "gu-IN": { name: "Gujarati", coach: "મોટાભાઈ (he, an older brother)", you: "તમે / તમારું / કરો, never તું / તારું / કર" },
  "pa-IN": { name: "Punjabi", coach: "ਵੀਰ ਜੀ (he, an older brother)", you: "ਤੁਸੀਂ / ਤੁਹਾਡਾ / ਕਰੋ ਜੀ, never ਤੂੰ / ਤੇਰਾ / ਕਰ" },
  "od-IN": { name: "Odia", coach: "ଭାଇନା (he, an older brother)", you: "ଆପଣ / ଆପଣଙ୍କ / କରନ୍ତୁ, never ତୁ / ତୁମ / କର" },
} as const;
type Code = keyof typeof TARGETS;

const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

async function polish(code: Code) {
  const t = TARGETS[code];
  const file = `i18n/ui.${code}.json`;
  const draft = JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
  mkdirSync("notes", { recursive: true });
  if (!process.env.ONLY) writeFileSync(`notes/ui.${code}.draft.json`, JSON.stringify(draft, null, 2) + "\n");
  // ONLY=key1,key2 polishes just those keys (new strings), leaving earlier hand fixes alone.
  const only = process.env.ONLY?.split(",").map(k => k.trim());
  const keys = (Object.keys(UI_EN) as UiKey[]).filter(
    k => draft[k] && (!only || only.includes(k)) && /[A-Za-z]{2,}/.test(UI_EN[k].replace(/\{\w+\}/g, "")),
  );
  const out = { ...draft };
  let kept = 0;
  for (let i = 0; i < keys.length; i += 40) {
    const batch = keys.slice(i, i + 40);
    const numbered = batch.map((k, j) => `${j + 1}. EN: ${UI_EN[k]}\n   DRAFT: ${draft[k]}`).join("\n");
    const text = await chat({
      model: CHAT_SMART,
      reasoningEffort: "none",
      temperature: 0.2,
      maxTokens: 6000,
      messages: [
        {
          role: "system",
          content:
            `You are a native ${t.name} speaker fixing on-screen text for "OneMoreSet", a home workout app used by parents and elders. ` +
            `Each item has the English and a machine-translated ${t.name} draft. Return the corrected ${t.name}. Rules: ` +
            `always the respectful form (${t.you}); "anna" in the English is the coach, ${t.coach}; ` +
            `short, everyday words as people say them, not bookish; button labels stay short; ` +
            `common workout words (squats, push-ups, set, reps, plan, workout) may be written in ${t.name} script; ` +
            `keep every {placeholder} exactly as written, in English letters; keep emoji, numbers and punctuation like · × →; ` +
            `if the draft is already right, return it unchanged. ` +
            `Output exactly one numbered line per item: the number, a dot, then the ${t.name} text only.`,
        },
        { role: "user", content: numbered },
      ],
    });
    const got: Record<number, string> = {};
    for (const line of text.split("\n")) {
      const m = line.match(/^\s*(\d+)[.)]\s*(.+)$/);
      if (m) got[Number(m[1])] = m[2].replace(/^(DRAFT|FIXED|OUT):\s*/i, "").trim();
    }
    batch.forEach((k, j) => {
      const v = got[j + 1];
      if (v && holes(v) === holes(UI_EN[k])) out[k] = v;
      else kept++;
    });
    writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  }
  const changed = keys.filter(k => out[k] !== draft[k]).length;
  console.log(`${t.name}: ${changed} of ${keys.length} changed${kept ? `, ${kept} kept as drafted` : ""}`);
}

async function main() {
  const want = process.argv.slice(2) as Code[];
  for (const code of (want.length ? want : (Object.keys(TARGETS) as Code[]))) await polish(code);
}

if (process.argv[1]?.endsWith("polish-ui.ts")) main().catch(e => {
  console.error(e);
  process.exit(1);
});
