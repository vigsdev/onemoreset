# OneMoreSet

**A workout coach in your browser that helps a daily workout habit stick. It watches you, counts your reps, and talks with you in 10 Indian languages or English: it asks how you feel each morning, changes today’s plan to match, and remembers you tomorrow.**

Built for the [Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Track: **Resolution 02 · Hit the Gym**

**Try it:** [oms.vigs.dev](https://oms.vigs.dev) (laptop or phone, Chrome works best)

## Updates

**Dec 29: final submission**
- The OMS logo is now the browser tab icon, and sharing the link on X, WhatsApp or LinkedIn shows a proper preview card. Search engines get a sitemap.
- Say when you ate (“afternoon”, “மத்தியானம்”, “दोपहर”) and the meal goes under lunch, even if you log it at night. Before, “afternoon” wasn’t understood and the clock decided.
- The intro below is rewritten for what OneMoreSet does today, and the coach’s name is written Anna everywhere.
- The how-to and the Sarvam table below now cover everything: the daily check-in, the chat that acts, meal logging, the four tabs and all 11 languages.
- Morning reminder: turn it on in the Me tab and Anna sends a notification around 7 every morning, asking how you feel, in your language. Tap it and the check-in opens. On iPhone, add OMS to the home screen first.

**Dec 28: the chat, tested and tightened**
- When you open the chat and haven’t checked in yet, Anna asks how you’re feeling first. Your answer sets today’s plan.
- Tell him your name (“my name is…”, “en peru…”, “mera naam…”) and he remembers it.
- Say “speak in Tamil” or “Hindi mein bolo” and the whole app switches, with Anna answering in that language right away. Replies are always in the language’s own script, even if you type it in English letters.
- If the mic reopens after Anna speaks and you say nothing, it just goes quiet. No error.
- Sheets like the meal log now open above the bottom tab bar.
- On a phone, the top of the workout screen no longer piles up: the logo, the 30-second clock and the skeleton switch each have their own space.

**Dec 27, night: talk to Anna any time, and a proper app**
- **Anna does things, not just talks.** Say “I only have 10 minutes today” and today’s plan gets shorter. Say what you ate and it’s logged with protein. Say “let’s start” and the workout opens. Every change shows up in the chat with an Undo.
- **Talk to Anna, about anything fitness.** The lime button at the bottom of every screen opens a voice chat. Ask about workouts, food, sleep or a sore knee, in your language, and Anna answers out loud. After he answers, the mic opens again, so it runs like a conversation. You can type instead if you prefer. Saaras writes down what you said, Sarvam 105B answers as Anna, Bulbul speaks it.
- **Anna remembers what matters.** Tell him “I don’t eat eggs” or “my left knee hurts on deep squats” and he keeps it for next time. It’s all listed under **Me → What Anna remembers**, and you can delete any of it.
- **Four tabs instead of one long page.** **Today** has your check-in, today’s number and session. **Progress** shows 12 weeks of workout days, form scores for your last workouts, reps this week for each exercise, your plan and recent workouts. **Food** shows protein today against your target, each meal as a bar, and the last 7 days. **Me** has your details and what Anna remembers.
- **A landing page that explains itself.** First-time visitors see what Anna does, with a live rep counter and meal bars, can hear him in all 11 languages, and can talk to him before setting anything up.
- Everything still stays on your phone. No account, no sign-up.

**Dec 27: less tapping, more talking**
- **Your first try is the 30-second check.** The squats you do on the first screen set your plan, so there’s no second test afterwards.
- **Anna asks, the mic opens.** On the “tell Anna about you” step he asks out loud and listens straight away. No tap needed. Tapping through still works.
- **One tap starts the day.** On the home screen, tap the orb once: Anna asks how you feel, hears your answer, replies, and today’s session starts by itself a few seconds later. “Not now” stops it.
- **One session, start to finish.** Exercises flow into each other. Anna says what’s next (“Good! Next up, chair stands.”) and the camera stays on. Confetti waits for the end.
- **Then food.** After “see you tomorrow?”, Anna asks what you ate today and the meal log opens already listening.
- **A clearer 30-second check.** The clock is big enough to read from across the room and turns green for the last 10 seconds. Anna keeps counting out loud through “ten seconds left”.

**Dec 26, night: 10 Indian languages, and you can just talk to Anna**
- Five more languages: **Bengali, Marathi, Gujarati, Punjabi and Odia**. With Tamil, Hindi, Telugu, Kannada and Malayalam that’s 10, plus English. The language switch at the top is now a menu.
- **Try before you set up.** The first button starts 30 seconds of squats with Anna. The camera opens and he counts right away. The plan comes after, once you’ve felt it.
- **Set up by talking.** Anna asks your name, age and how much time you have. Answer in one go, in your language (“I’m Meena, 58, my knees hurt, 15 minutes a day”), and the form fills itself. Saaras writes down what you said and Sarvam 105B picks out the details. Tapping through the questions still works.
- **Start means start.** From your plan, “Start” opens the camera with the plan’s numbers. No second setup screen.
- **A better finish.** After a workout you see your streak and tomorrow’s target, while Anna sums up the day out loud.
- **Body lines on or off.** During a set, a button at the top right hides or shows the lines drawn over your body. Counting works the same either way, and the app remembers your choice.

**Dec 26, evening: three more languages**
- Anna now speaks **Telugu, Kannada and Malayalam** too (in Malayalam he’s your *chettan*). Pick one in the switch at the top or on the first setup screen.
- Every screen, every rep count and every coaching cue is in that language, with its own voice. You can answer him in it, mixed with English if you like.
- Screen text was drafted with **Sarvam Translate** and polished with Sarvam 105B (the respectful “you”, Anna as an older brother). Anna’s lines were rewritten in a warm, spoken register with Sarvam 105B and voiced with Bulbul.
- These are first drafts. If you speak one of them and something sounds off, open an issue.

**Dec 26, afternoon: scan your food**
- Take a photo of your plate and Anna works out what’s on it: rice, sambar, poriyal, dal. Each dish comes back with protein and calories, in your language. Remove anything he got wrong, then save.
- Or take a photo of a pack’s nutrition table. He reads the exact protein per serving and shows you the line he read.
- Both use **Sarvam Document AI** (the Sarvam Vision model), new in this update.
- If your browser can’t open the camera, the workout now says so in plain words instead of showing an error.

**Dec 26, morning: a new home and daily sessions**
- Tell Anna how many minutes you have, and he plans a session of a few exercises that fills that time.
- A new home screen with today’s session, your protein for the day and recent workouts.
- Clearer text on every screen, bigger buttons for replay and change, and Noto Sans fonts for Tamil and Hindi.
- On a phone, a banner shows how to add OneMoreSet to your home screen.


---

Most workout resolutions die by day 3. The gym is far or costs money, and the apps meant to help count silently, speak only English and forget you by tomorrow.

OneMoreSet is Anna, an older brother (*anna* in Tamil, भैया in Hindi) who coaches you at home, in 10 Indian languages or English:

- **Asks how you feel each morning** and changes today’s workout to match: lighter when you’re tired, a short walk when something hurts, a little more when you feel great.
- **Counts every rep out loud** while the camera watches your squats, push-ups, chair stands or jumping jacks, and scores your form.
- **Corrects you in your language**: “நெஞ்ச நிமிர்த்துங்க!”, “अपनी पीठ सीधी रखिए।”
- **Asks for one more set** when the last one went well. Answer out loud, in your language, English or a mix.
- **Talks with you any time, and acts on it.** “I only have 10 minutes today” shortens the plan. “I had 2 idli for breakfast” logs the meal with protein.
- **Remembers you.** Your streak, your meals, your name, and things like “no eggs” or “left knee hurts”.
- **Checks on you.** Turn on the morning reminder and he sends a notification around 7.
- **Stops when he should.** Say your knee hurts and the workout ends, kindly.

## How to use it

1. Open the site on a laptop, or on a phone propped up about 2 m away. Pick your language at the top right.
2. Try the 30-second check, or tell Anna about yourself (age, why you want to work out, minutes a day) to get a plan.
3. Each day Anna asks how you’re feeling. Say it out loud; today’s workout changes with your answer.
4. Step back until the camera sees your whole body. Anna counts your reps, checks your form and asks for one more set when you’ve got it in you.
5. Tap the lime button any time to talk to Anna about workouts, food or sleep. He can also act on what you say: “I only have 10 minutes today”, “I had 2 idli for breakfast”, “let’s start”, “speak in Tamil”.
6. Log meals by voice or with a photo of your plate. Say when you ate (“afternoon I had rice and chicken curry”) and each meal goes in the right place. **Progress**, **Food** and **Me** show your streak, form, protein and what Anna remembers.
7. In **Me**, turn on the morning reminder. Anna sends a notification around 7 every day, asking how you feel. On iPhone, add OneMoreSet to the home screen first.

No account needed. Everything is saved on your device.

Your camera never leaves your device. Rep counting runs in the browser with MediaPipe.

## How it uses Sarvam AI

| Product | Job in OneMoreSet |
|---|---|
| **Bulbul** (`bulbul:v4-flash`) | Anna’s voice. Rep counts and cues are pre-rendered; greetings and wrap-ups are spoken live. |
| **Saaras** (`saaras:v4`, codemix) | Hears everything you say: setup, the morning check-in, “one more set?”, meals and the chat, including Tanglish and Hinglish. |
| **Sarvam 105B** | Writes the greeting and wrap-up from your real numbers, builds your plan, turns a spoken meal into dishes with protein, and is Anna in the chat: it answers, remembers what matters (“left knee hurts”) and picks the action to take (change today’s plan, log a meal, start a workout). |
| **Sarvam Prism** | Decides “one more set?” from how the set went, and reads what you meant when you answer. |
| **Mayura** | First-draft translation of the coach’s lines into colloquial Tamil and Hindi. |
| **Sarvam Translate** (`sarvam-translate:v1`) | Every screen in Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi and Odia, and the first draft of Anna’s lines in them. |
| **Sarvam Document AI** (`sarvam-vision-v1`) | Reads a photo of your plate (which dishes, how much) or a pack’s nutrition table (exact protein per serving). |

## Run it locally

You need Node.js 20 or newer and a Sarvam API key from [Sarvam Indus](https://indus.sarvam.ai/key-management).

```bash
git clone https://github.com/vigsdev/onemoreset.git
cd onemoreset
npm install
cp .env.example .env.local    # then paste your key after SARVAM_API_KEY=
npm run smoke                 # optional: calls each Sarvam product once to check the key
npm run dev                   # open http://localhost:3000
```

Allow camera and microphone access when the browser asks. The camera only works on `localhost` or HTTPS.

Other commands:

```bash
npm test                                              # rep counting and coach tests
npx tsx --env-file=.env.local scripts/gen-audio.ts    # re-render coach clips (only missing ones)
```

## Deploy

Works on Vercel as is: import the repo, add `SARVAM_API_KEY` as an environment variable, deploy. The coach clips are committed in `public/audio`, so the build never calls Sarvam.

For the morning reminder, also:
- add a Redis database from the Vercel Marketplace (it sets `REDIS_URL`; Upstash's `KV_REST_API_URL` and `KV_REST_API_TOKEN` work too),
- add push keys from `npx web-push generate-vapid-keys` as `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`,
- add a `CRON_SECRET`. The daily job is in `vercel.json`.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind · Motion · MediaPipe Pose · Sarvam AI
