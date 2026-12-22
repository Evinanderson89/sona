# Sona

A speaking coach that helps you describe videos more evocatively.

You paste a YouTube link. Sona pulls the transcript and asks Claude to write four model descriptions in different styles (funny, interesting, vivid, warm). Then you record yourself describing the same clip. Sona scores you on vividness, warmth, and engagement, suggests a rewrite in your voice, and journals the take so you can hear yourself improve.

There's also an Improv mode that throws a curveball constraint at you ("no adjectives", "as if whispering a secret", "three sentences, each shorter than the last"), so you stretch.

Ships as one Expo app for **iOS, Android, and web** plus a tiny Hono backend that holds your Anthropic key.

## The idea: your voice, knitted

Every half second you speak becomes a stitch. Its color is your pitch relative to
your own middle, and a pause leaves a gap. Stitches appear while you talk, and every
take joins one scarf on the home screen. The logic is in `packages/shared/src/knit.ts`
and the drawing in `apps/mobile/components/Fabric.tsx`. Pitch needs the browser's audio
tools, so takes made on iOS or Android (or typed) show as undyed yarn for now.

## Interview practice

Add a job interview you have coming up: role, date, who's interviewing you, and optionally the job description and your background. Sona then:

1. Writes the six questions that interviewer is most likely to ask.
2. Picks a drill for each day: untried questions first, then your weakest. The day before is a longer dress rehearsal, and the day itself is a single warm-up.
3. Asks a follow-up based on what you said, then picks your weakest answer and has you redo it with one thing to change.
4. Shows both attempts side by side, with playback.
5. Asks how it went, and carries your notes into the next round's questions.

It works without calibrating first. If you have calibrated, your delivery is judged against your own baseline.

Use it on the web for now. On iOS and Android you have to type your answers, for the reason under "Notes on speech-to-text", and there is no playback.

## Repo layout

```
Sona/
├── apps/
│   ├── api/           # Hono backend — proxies Anthropic
│   └── mobile/        # Expo (React Native + Expo Router) — iOS/Android/Web
├── packages/
│   └── shared/        # Types, prompts, scoring, YouTube helpers
└── package.json       # npm workspace root
```

## One-time setup

```bash
cd ~/Documents/Sona
npm install
cp .env.example apps/api/.env
# Edit apps/api/.env and paste your Anthropic key
```

## Run it

In one terminal, start the API:

```bash
npm run api
# → Sona API listening on http://localhost:8787
```

In another, run the mobile app:

```bash
# Web (fastest to iterate)
npm run web

# iOS Simulator (requires Xcode)
npm run ios

# Android emulator
npm run android

# Or scan the QR with Expo Go on your phone
npm run mobile
```

**On a physical phone:** Expo will auto-detect your Mac's LAN IP and point the app at `http://<lan-ip>:8787`. If that fails, set `EXPO_PUBLIC_API_URL=http://<your-mac-ip>:8787` in `apps/mobile/.env` before running.

## Test it

```bash
npm test            # drill, scoring and API tests; no API key needed
npm run typecheck
```

## Notes on speech-to-text

- **Web:** uses the browser's built-in Web Speech API. Works in Chrome and Safari, no extra setup.
- **iOS / Android:** the app records audio with `expo-av`, but on-device transcription is wired as a placeholder — after stopping, you can type or paste what you said. Adding native STT (`expo-speech-recognition` or `@react-native-voice/voice`) requires an EAS build, which is a follow-up step beyond Expo Go.

This split keeps the web build instantly usable while the mobile build needs one more layer of native integration.

## Building for the App Store / Play Store

You'll need an Expo account and EAS CLI:

```bash
npm i -g eas-cli
eas login
eas build --platform ios
eas build --platform android
```

The `app.json` already has the bundle identifiers and required permission strings.

## Costs

Each "Score me" tap is one Claude Sonnet 4.6 call (≈1–2k tokens in, ≈800 tokens out). Each "Analyze video" is similar. Improv rerolls are tiny (<400 tokens). Budget pennies per session.

An interview costs one call to write the questions, then one call per answer (three for a normal drill, plus one for the redo).

## What's intentionally local

- The journal lives in `AsyncStorage` per device. Nothing leaves your machine except the prompts that go to Claude, the YouTube transcript fetch, and whatever your browser's speech recognition sends to its own service (Chrome's does).
- Interviews live in `AsyncStorage` and their recordings in the browser's IndexedDB. Deleting an interview deletes its recordings.
- The Anthropic key sits in `apps/api/.env`, never in the mobile bundle.

## License

MIT (do whatever you like).
