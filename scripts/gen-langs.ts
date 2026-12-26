// Adds a new language to OneMoreSet: screen text and the coach's fixed lines.
//   Screen text (lib/i18n/ui.ts → i18n/ui.<lang>.json): Sarvam Translate (sarvam-translate:v1).
//   Coach lines (lib/coach/lines.ts → i18n/coach.<lang>.json): Sarvam Translate as a first draft,
//   then a Sarvam 105B rewrite in the warm older-brother voice, which is what the app speaks.
// Keeps entries that already exist, so it can be re-run after a failure or a hand fix.
// Then render the voice clips: npx tsx --env-file=.env.local scripts/gen-audio.ts te-IN kn-IN ml-IN
// Run: npx tsx --env-file=.env.local scripts/gen-langs.ts [te-IN kn-IN ml-IN]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { LINES, type LineId } from "../lib/coach/lines";
import { UI_EN, type UiKey } from "../lib/i18n/ui";
import { translate as translateOnce } from "../lib/sarvam/translate";
import { chat, CHAT_SMART } from "../lib/sarvam/chat";

type Target = { code: "te-IN" | "kn-IN" | "ml-IN" | "bn-IN" | "mr-IN" | "gu-IN" | "pa-IN" | "od-IN"; name: string; coach: string; respect: string; style: string; example: string };

const TARGETS: Target[] = [
  {
    code: "te-IN",
    name: "Telugu",
    coach: "అన్న (anna)",
    respect: "మీరు / చేయండి, never నువ్వు / చెయ్యి",
    style: "everyday spoken Telugu, not bookish. Gym words like squats, set, plan can be written in Telugu script.",
    example: "'Only three more!' -> 'ఇంకా మూడే!', 'Chest up!' -> 'ఛాతీ పైకి పెట్టండి!'",
  },
  {
    code: "kn-IN",
    name: "Kannada",
    coach: "ಅಣ್ಣ (anna)",
    respect: "ನೀವು / ಮಾಡಿ, never ನೀನು / ಮಾಡು",
    style: "everyday spoken Bengaluru Kannada, not bookish. Gym words like squats, set, plan can be written in Kannada script.",
    example: "'Only three more!' -> 'ಇನ್ನೂ ಮೂರೇ!', 'Chest up!' -> 'ಎದೆ ಮೇಲೆ ಇಟ್ಕೊಳ್ಳಿ!'",
  },
  {
    code: "ml-IN",
    name: "Malayalam",
    coach: "ചേട്ടൻ (chettan)",
    respect: "നിങ്ങൾ / ചെയ്യൂ, never നീ / ചെയ്യ്",
    style: "everyday spoken Malayalam, not bookish. Gym words like squats, set, plan can be written in Malayalam script.",
    example: "'Only three more!' -> 'ഇനി മൂന്നെണ്ണം കൂടി മാത്രം!', 'Chest up!' -> 'നെഞ്ച് നിവർത്തൂ!'",
  },
  {
    code: "bn-IN",
    name: "Bengali",
    coach: "দাদা (dada)",
    respect: "আপনি / করুন, never তুই / তুমি / কর",
    style: "everyday spoken Bengali (Kolkata), not bookish (চলিত ভাষা, not সাধু). Gym words like squats, set, plan can be written in Bengali script.",
    example: "'Only three more!' -> 'আর মাত্র তিনটে!', 'Chest up!' -> 'বুকটা সোজা রাখুন!'",
  },
  {
    code: "mr-IN",
    name: "Marathi",
    coach: "दादा (dada)",
    respect: "तुम्ही / करा, never तू / कर",
    style: "everyday spoken Marathi (Pune/Mumbai), not bookish. Gym words like squats, set, plan can be written in Devanagari.",
    example: "'Only three more!' -> 'फक्त तीन अजून!', 'Chest up!' -> 'छाती वर ठेवा!'",
  },
  {
    code: "gu-IN",
    name: "Gujarati",
    coach: "મોટાભાઈ (motabhai)",
    respect: "તમે / કરો, never તું / કર",
    style: "everyday spoken Gujarati, not bookish. Gym words like squats, set, plan can be written in Gujarati script.",
    example: "'Only three more!' -> 'બસ ત્રણ વધુ!', 'Chest up!' -> 'છાતી ઊંચી રાખો!'",
  },
  {
    code: "pa-IN",
    name: "Punjabi",
    coach: "ਵੀਰ ਜੀ (veer ji)",
    respect: "ਤੁਸੀਂ / ਕਰੋ ਜੀ, never ਤੂੰ / ਕਰ",
    style: "everyday spoken Punjabi in Gurmukhi script, warm, not bookish. Gym words like squats, set, plan can be written in Gurmukhi.",
    example: "'Only three more!' -> 'ਬੱਸ ਤਿੰਨ ਹੋਰ!', 'Chest up!' -> 'ਛਾਤੀ ਉੱਤੇ ਰੱਖੋ ਜੀ!'",
  },
  {
    code: "od-IN",
    name: "Odia",
    coach: "ଭାଇନା (bhaina)",
    respect: "ଆପଣ / କରନ୍ତୁ, never ତୁ / କର",
    style: "everyday spoken Odia, not bookish. Gym words like squats, set, plan can be written in Odia script.",
    example: "'Only three more!' -> 'ଆଉ ମାତ୍ର ତିନିଟା!', 'Chest up!' -> 'ଛାତି ସିଧା ରଖନ୍ତୁ!'",
  },
];

/** Translate, waiting and retrying when the API says to slow down. */
async function translate(opts: Parameters<typeof translateOnce>[0]): Promise<string> {
  for (let i = 0; ; i++) {
    try {
      return await translateOnce(opts);
    } catch (e) {
      if (i >= 4 || !/rate limit|429/i.test((e as Error).message)) throw e;
      await new Promise(r => setTimeout(r, 2000 * (i + 1)));
    }
  }
}

const read = <T>(f: string, empty: T): T => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : empty);
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

/** The English source, with the coach's name as this language says it. */
const COACH_EN: Partial<Record<Target["code"], string>> = { "ml-IN": "chettan", "bn-IN": "dada", "mr-IN": "dada", "gu-IN": "motabhai", "pa-IN": "veer ji", "od-IN": "bhaina" };
function source(en: string, t: Target) {
  const c = COACH_EN[t.code];
  return c ? en.replace(/\banna\b/g, c).replace(/\bAnna\b/g, c[0].toUpperCase() + c.slice(1)) : en;
}

async function uiFor(t: Target) {
  const file = `i18n/ui.${t.code}.json`;
  const out = read<Record<string, string>>(file, {});
  const todo = (Object.keys(UI_EN) as UiKey[]).filter(k => !out[k]);
  console.log(`${t.name} screen text: ${todo.length} to translate`);
  let bad = 0;
  for (let i = 0; i < todo.length; i += 4) {
    await Promise.all(
      todo.slice(i, i + 4).map(async k => {
        const en = UI_EN[k];
        // Numbers-only or symbol-only strings ("30–39", "{i} / {n}") need no translation.
        if (!/[A-Za-z]{2,}/.test(en.replace(/\{\w+\}/g, ""))) return void (out[k] = en);
        try {
          // "{sets}" gets translated as a word; "{0}" survives. Swap in numbers, then swap back.
          const names = en.match(/\{\w+\}/g) ?? [];
          const masked = names.reduce((x, n, i) => x.replace(n, `{${i}}`), source(en, t));
          let tr = await translate({ input: masked, from: "en-IN", to: t.code, model: "sarvam-translate:v1", mode: "formal" });
          names.forEach((n, i) => (tr = tr.replace(`{${i}}`, n)));
          if (holes(tr) !== holes(en)) throw new Error(`placeholders changed: ${tr}`);
          out[k] = tr.trim();
        } catch (e) {
          bad++;
          console.log(`  ❌ ${k}: ${(e as Error).message.slice(0, 120)}`);
        }
      }),
    );
    writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  }
  console.log(`  done${bad ? `, ${bad} left in English` : ""}`);
}

type Entry = { en: string; mayura: string; anna: string; chosen: "mayura" | "anna" };

async function coachFor(t: Target) {
  const file = `i18n/coach.${t.code}.json`;
  const out = read<Record<string, Entry>>(file, {});
  const ids = (Object.keys(LINES) as LineId[]).filter(id => !out[id]?.anna);
  console.log(`${t.name} coach lines: ${ids.length} to write`);
  if (!ids.length) return;

  // First draft: Sarvam Translate. "mayura" keeps the field name the other languages use.
  const draft: Record<string, string> = {};
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(
      ids.slice(i, i + 4).map(async id => {
        draft[id] = await translate({ input: source(LINES[id].en, t), from: "en-IN", to: t.code, model: "sarvam-translate:v1", mode: "formal" }).catch(() => "");
      }),
    );
  }

  // The voice: Sarvam 105B rewrites each line the way an older brother would say it.
  const numbered = ids.map((id, i) => `${i + 1}. ${source(LINES[id].en, t)}  (context: ${LINES[id].note})`).join("\n");
  const text = await chat({
    model: CHAT_SMART,
    reasoningEffort: "none",
    temperature: 0.4,
    maxTokens: 5000,
    messages: [
      {
        role: "system",
        content:
          `You are a native ${t.name} speaker writing voice lines for "OneMoreSet", a home workout coach app. ` +
          `The coach is a warm older brother, ${t.coach}: encouraging, a little playful, never shouts or shames. ` +
          `Users include parents and elders, so always use the respectful form (${t.respect}) while staying warm and casual. ` +
          `Translate each English line into natural SPOKEN ${t.name} in ${t.name} script: ${t.style} ` +
          `If a line greets with "Vanakkam", use the usual ${t.name} greeting instead. ` +
          `Keep each line short enough to say in under 3 seconds. Example: ${t.example}. ` +
          `Output exactly one numbered line per input, ${t.name} only, no English translation, no context notes.`,
      },
      { role: "user", content: numbered },
    ],
  });
  const anna: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(\d+)[.)]\s*(.+)$/);
    if (m && ids[Number(m[1]) - 1]) anna[ids[Number(m[1]) - 1]] = m[2].trim();
  }
  let missing = 0;
  for (const id of ids) {
    const a = anna[id] || draft[id];
    if (!a) {
      missing++;
      continue;
    }
    out[id] = { en: LINES[id].en, mayura: draft[id], anna: a, chosen: "anna" };
  }
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`  done${missing ? `, ${missing} missing (re-run)` : ""}`);
}

async function main() {
  const want = process.argv.slice(2);
  for (const t of TARGETS.filter(t => !want.length || want.includes(t.code))) {
    await uiFor(t);
    await coachFor(t);
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
