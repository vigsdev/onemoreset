# ⚡ OneMoreSet

**A workout coach in your browser that watches you, counts your reps and talks to you in your own language.**

Built for the [Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) · Track: **Resolution 02 · Hit the Gym**

Most home-workout content is in English and passive. OneMoreSet is a warm "anna" (older brother) coach who speaks Tamil, Hindi or English. Prop your phone up, and it counts every squat out loud, corrects your form, asks for *one more set* when you've got it in you, and logs what you ate when you just say it.

> 🚧 Work in progress during build week (Dec 25–29, 2026).

## How it uses Sarvam AI

| Product | Model | Job in OneMoreSet |
|---|---|---|
| **Bulbul** | `bulbul:v4-flash` | The coach's voice: counts, form cues, encouragement |
| **Saaras** | `saaras:v4` | Voice commands and spoken meal logging (Tanglish/Hinglish via `codemix`) |
| **Sarvam 105B** | `sarvam-105b`, `sarvam-105b-conversations` | Meal → calories and protein (structured JSON), live coach lines, weekly summary |
| **Sarvam Prism** | `sarvam-prism` | Voice command intent, and the "one more set?" decision with a probability |
| **Mayura / Sarvam Translate** | `mayura:v1`, `sarvam-translate:v1` | Colloquial coach lines, food names in both scripts, language detection |

Pose detection runs **on your device** with MediaPipe. Your camera never leaves your phone.

## Setup

```bash
npm install
cp .env.example .env.local   # then add your SARVAM_API_KEY
npm run smoke                # calls each Sarvam product once
npm run dev                  # http://localhost:3000
npm test                     # rep engine tests
```

Get an API key from [Sarvam Indus](https://indus.sarvam.ai/key-management).

## Stack

Next.js · React 19 · TypeScript · [Arc UI](https://uiarc.dev) · Motion · MediaPipe Pose · Sarvam AI APIs
