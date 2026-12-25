// Everything the app shows on screen, in the user's language. Hand-written Tamil and Hindi, in the same
// spoken register as anna: everyday words, workout words (squats, plan, set) in the native script.
// Use: const t = ui(lang); t("next"), t("reason_tested", { n: 12 }).

type Lang = "ta-IN" | "hi-IN" | "en-IN";
type Entry = Record<Lang, string>;

const UI = {
  // Shared
  next: { "en-IN": "Next", "ta-IN": "அடுத்து", "hi-IN": "आगे" },
  back: { "en-IN": "← Back", "ta-IN": "← பின்னாடி", "hi-IN": "← पीछे" },
  skip: { "en-IN": "Skip", "ta-IN": "ஸ்கிப்", "hi-IN": "छोड़ें" },
  home: { "en-IN": "Home", "ta-IN": "ஹோம்", "hi-IN": "होम" },
  squats: { "en-IN": "squats", "ta-IN": "ஸ்குவாட்ஸ்", "hi-IN": "स्क्वैट्स" },
  pushups: { "en-IN": "push-ups", "ta-IN": "புஷ்-அப்ஸ்", "hi-IN": "पुश-अप्स" },
  day_n: { "en-IN": "Day {n}", "ta-IN": "நாள் {n}", "hi-IN": "दिन {n}" },

  // Setup questions
  ask_lang: { "en-IN": "Which language should anna speak?", "ta-IN": "அண்ணா எந்த மொழியில பேசணும்?", "hi-IN": "भैया किस भाषा में बोलें?" },
  ask_name: { "en-IN": "What should anna call you?", "ta-IN": "உங்க பேர் என்ன?", "hi-IN": "आपका नाम क्या है?" },
  ask_age: { "en-IN": "How old are you?", "ta-IN": "உங்க வயசு?", "hi-IN": "आपकी उम्र?" },
  ask_why: { "en-IN": "Why do you want to work out?", "ta-IN": "ஏன் workout பண்ணணும்னு நினைக்கிறீங்க?", "hi-IN": "आप कसरत क्यों करना चाहते हैं?" },
  ask_weight: { "en-IN": "Your weight? (optional)", "ta-IN": "உங்க எடை? (விருப்பம்)", "hi-IN": "आपका वज़न? (ज़रूरी नहीं)" },
  ask_check: { "en-IN": "Let’s see where you are", "ta-IN": "எங்க இருக்கீங்கன்னு பாக்கலாம்", "hi-IN": "देखते हैं आप कहाँ हैं" },
  weight_label: { "en-IN": "Weight in kg", "ta-IN": "எடை, கிலோவில்", "hi-IN": "वज़न, किलो में" },
  name_placeholder: { "en-IN": "Your name", "ta-IN": "உங்க பேர்", "hi-IN": "आपका नाम" },
  step_of: { "en-IN": "{i} of {n}", "ta-IN": "{i} / {n}", "hi-IN": "{i} / {n}" },

  age_under30: { "en-IN": "Under 30", "ta-IN": "30-க்கு கீழ", "hi-IN": "30 से कम" },
  age_30s: { "en-IN": "30–39", "ta-IN": "30–39", "hi-IN": "30–39" },
  age_40s: { "en-IN": "40–49", "ta-IN": "40–49", "hi-IN": "40–49" },
  age_50s: { "en-IN": "50–59", "ta-IN": "50–59", "hi-IN": "50–59" },
  age_60plus: { "en-IN": "60+", "ta-IN": "60+", "hi-IN": "60+" },

  why_lose_weight: { "en-IN": "Lose weight", "ta-IN": "எடை குறைக்க", "hi-IN": "वज़न कम करना" },
  why_stronger: { "en-IN": "Get stronger", "ta-IN": "ஸ்ட்ராங்கா ஆக", "hi-IN": "ताक़त बढ़ाना" },
  why_active: { "en-IN": "Stay active", "ta-IN": "ஆக்டிவா இருக்க", "hi-IN": "चुस्त रहना" },
  why_joints: { "en-IN": "Knees and back", "ta-IN": "முட்டி, முதுகுக்காக", "hi-IN": "घुटने और कमर" },
  why_start: { "en-IN": "Just start", "ta-IN": "சும்மா ஆரம்பிக்க", "hi-IN": "बस शुरुआत करनी है" },

  weight_note: {
    "en-IN": "Only used for a daily protein target. It stays on this device.",
    "ta-IN": "தினசரி புரோட்டீன் அளவுக்கு மட்டும் தான். உங்க போன்லயே இருக்கும், வேற எங்கயும் போகாது.",
    "hi-IN": "सिर्फ़ रोज़ के प्रोटीन लक्ष्य के लिए। यह इसी फ़ोन पर रहता है, कहीं और नहीं जाता।",
  },

  // The 30-second check
  check_title: { "en-IN": "30-second check", "ta-IN": "30 செகண்ட் டெஸ்ட்", "hi-IN": "30 सेकंड का टेस्ट" },
  check_body: {
    "en-IN": "As many squats as you can in 30 seconds, with good form. Anna counts. Your plan starts from there.",
    "ta-IN": "30 செகண்ட்ல முடிஞ்ச அளவுக்கு ஸ்குவாட்ஸ் பண்ணுங்க, சரியான முறையில. அண்ணா எண்ணுவார். உங்க பிளான் அங்க இருந்து ஆரம்பிக்கும்.",
    "hi-IN": "30 सेकंड में जितने हो सकें उतने स्क्वैट्स, सही तरीके से। भैया गिनेंगे। आपका प्लान वहीं से शुरू होगा।",
  },
  check_body_live: {
    "en-IN": "As many squats as you can, with good form. The clock starts when the camera sees your whole body.",
    "ta-IN": "முடிஞ்ச அளவுக்கு ஸ்குவாட்ஸ் பண்ணுங்க, சரியான முறையில. கேமரா உங்க முழு உடம்பையும் பாத்ததும் டைமர் ஆரம்பிக்கும்.",
    "hi-IN": "जितने हो सकें उतने स्क्वैट्स, सही तरीके से। कैमरे को पूरा शरीर दिखते ही टाइमर शुरू होगा।",
  },
  tip_sideways: { "en-IN": "Laptop or phone sideways, about 2 m away", "ta-IN": "லேப்டாப் இல்ல போனை படுக்க வச்சு, 2 மீட்டர் தள்ளி", "hi-IN": "लैपटॉप या फ़ोन आड़ा रखें, करीब 2 मीटर दूर" },
  tip_body: { "en-IN": "Whole body in view, sound on", "ta-IN": "முழு உடம்பும் தெரியணும், சவுண்ட் ஆன்ல", "hi-IN": "पूरा शरीर दिखे, आवाज़ चालू" },
  tip_pain: { "en-IN": "Stop any time if something hurts", "ta-IN": "எங்கயாவது வலிச்சா உடனே நிறுத்துங்க", "hi-IN": "कहीं दर्द हो तो तुरंत रुकें" },
  check_start: { "en-IN": "Start the 30-second check", "ta-IN": "30 செகண்ட் டெஸ்ட் ஆரம்பிக்கலாம்", "hi-IN": "30 सेकंड का टेस्ट शुरू करें" },
  check_start_short: { "en-IN": "Start the check", "ta-IN": "டெஸ்ட் ஆரம்பி", "hi-IN": "टेस्ट शुरू करें" },
  check_skip: { "en-IN": "Skip, just give me a plan", "ta-IN": "ஸ்கிப், நேரா பிளான் குடுங்க", "hi-IN": "छोड़ें, सीधे प्लान दीजिए" },
  clock_waits: { "en-IN": "Starts when I can see you", "ta-IN": "உங்கள பாத்ததும் ஆரம்பிக்கும்", "hi-IN": "आप दिखते ही शुरू होगा" },
  end_set: { "en-IN": "End set", "ta-IN": "செட் முடி", "hi-IN": "सेट ख़त्म" },
  setup_tip: {
    "en-IN": "Turn your phone or laptop sideways, stand 2–3 m back so your whole body is in view. Sound on.",
    "ta-IN": "போன் இல்ல லேப்டாப்பை படுக்க வச்சு, 2–3 மீட்டர் தள்ளி நில்லுங்க, முழு உடம்பும் தெரியணும். சவுண்ட் ஆன்ல வைங்க.",
    "hi-IN": "फ़ोन या लैपटॉप आड़ा रखें, 2–3 मीटर पीछे खड़े हों ताकि पूरा शरीर दिखे। आवाज़ चालू रखें।",
  },

  // The plan
  plan_for: { "en-IN": "{name}, here’s your plan", "ta-IN": "{name}, இதோ உங்க பிளான்", "hi-IN": "{name}, यह रहा आपका प्लान" },
  plan_for_anon: { "en-IN": "Here’s your plan", "ta-IN": "இதோ உங்க பிளான்", "hi-IN": "यह रहा आपका प्लान" },
  plan_goal: { "en-IN": "{goal} {ex} a day", "ta-IN": "தினமும் {goal} {ex}", "hi-IN": "रोज़ {goal} {ex}" },
  plan_by: { "en-IN": "by day {days}", "ta-IN": "{days}-வது நாளுக்குள்", "hi-IN": "दिन {days} तक" },
  plan_play_again: { "en-IN": "Play anna’s message again", "ta-IN": "அண்ணா சொன்னதை மறுபடி கேளுங்க", "hi-IN": "भैया की बात फिर से सुनें" },
  reason_tested: {
    "en-IN": "You did {n} in 30 seconds, so day 1 starts close to that.",
    "ta-IN": "30 செகண்ட்ல {n} பண்ணீங்க, அதனால நாள் 1 அதுக்கு பக்கத்துல இருந்து ஆரம்பிக்குது.",
    "hi-IN": "आपने 30 सेकंड में {n} किए, इसलिए दिन 1 उसी के आसपास से शुरू होता है।",
  },
  reason_7_gentle: { "en-IN": "7 days, to build up slowly.", "ta-IN": "7 நாள், மெதுவா ஏத்திக்கலாம்.", "hi-IN": "7 दिन, धीरे-धीरे बढ़ाने के लिए।" },
  reason_7_age: { "en-IN": "7 days, for a gentler climb.", "ta-IN": "7 நாள், கொஞ்சம் மெதுவான ஏற்றம்.", "hi-IN": "7 दिन, थोड़ी आसान चढ़ाई के लिए।" },
  reason_age_soft: {
    "en-IN": "A softer goal for your age. Raise it if it feels easy.",
    "ta-IN": "உங்க வயசுக்கு கொஞ்சம் லேசான goal. ஈஸியா இருந்தா ஏத்திக்கோங்க.",
    "hi-IN": "आपकी उम्र के हिसाब से हल्का लक्ष्य। आसान लगे तो बढ़ा लीजिए।",
  },
  reason_lose: {
    "en-IN": "Daily reps add up. Pair it with your meals for weight loss.",
    "ta-IN": "தினமும் பண்ற reps சேர்ந்துக்கிட்டே வரும். எடை குறைய சாப்பாட்டையும் கவனிங்க.",
    "hi-IN": "रोज़ के reps जुड़ते जाते हैं। वज़न घटाने के लिए खाने पर भी ध्यान दीजिए।",
  },
  reason_protein: {
    "en-IN": "About {n} g protein a day helps your muscles recover.",
    "ta-IN": "தினமும் சுமார் {n} g புரோட்டீன், தசை சீக்கிரம் ரெக்கவர் ஆக உதவும்.",
    "hi-IN": "रोज़ करीब {n} g प्रोटीन मांसपेशियों को जल्दी ठीक होने में मदद करता है।",
  },
  edit_exercise: { "en-IN": "Exercise", "ta-IN": "பயிற்சி", "hi-IN": "कसरत" },
  edit_goal: { "en-IN": "Daily goal", "ta-IN": "தினசரி goal", "hi-IN": "रोज़ का लक्ष्य" },
  edit_days: { "en-IN": "Days", "ta-IN": "நாட்கள்", "hi-IN": "दिन" },
  less: { "en-IN": "Less", "ta-IN": "குறை", "hi-IN": "कम" },
  more: { "en-IN": "More", "ta-IN": "கூட்டு", "hi-IN": "ज़्यादा" },
  change_it: { "en-IN": "Change it", "ta-IN": "மாத்தணும்", "hi-IN": "बदलें" },
  sounds_good: { "en-IN": "Sounds good", "ta-IN": "சரி, இது ஓகே", "hi-IN": "ठीक है" },
  save_plan: { "en-IN": "Save my plan", "ta-IN": "இந்த பிளான் ஓகே", "hi-IN": "प्लान सेव करें" },
  plan_disclaimer: {
    "en-IN": "A plan, not medical advice. Anna adjusts it as you go.",
    "ta-IN": "இது ஒரு பிளான், மருத்துவ ஆலோசனை இல்ல. நீங்க பண்ணப் பண்ண அண்ணா மாத்துவார்.",
    "hi-IN": "यह एक प्लान है, डॉक्टरी सलाह नहीं। आप जैसे-जैसे करेंगे, भैया इसे बदलते रहेंगे।",
  },
  redo_setup: { "en-IN": "Redo setup", "ta-IN": "மறுபடி ஆரம்பிக்க", "hi-IN": "फिर से शुरू करें" },
} as const satisfies Record<string, Entry>;

export type UiKey = keyof typeof UI;

/** Text for one language. Unknown languages fall back to English; {name} placeholders are filled from vars. */
export function ui(lang: string) {
  const l: Lang = lang === "ta-IN" || lang === "hi-IN" ? lang : "en-IN";
  return (key: UiKey, vars: Record<string, string | number> = {}) =>
    UI[key][l].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
