# My Baby AI — v0.8.1

Neon virtual-companion dashboard: 3D avatar, chat, mood, reactions, voice and an optional face-tracking camera.

## Run
Needs Node.js 20.19+.
```
npm install
npm run dev            # UI only; chat uses the built-in phrase engine
```

### Chat with Claude (recommended)
```
cp .env.example .env   # put your ANTHROPIC_API_KEY in .env
npm run dev:all        # UI + local API server
```
The key stays on the local server (`server/index.js`) and is never sent to the browser. The UI detects the server
automatically ("Claude is connected"); if it's down or has no key, chat falls back to the built-in phrases.
Default model `claude-sonnet-5-5` (override with `MBA_MODEL`). Your messages are sent to Anthropic to generate replies.
For a public deployment add authentication and stronger rate limiting first — the included guard is only 30 req/min/IP.

### Your own 3D character
Open **Customization → My character model** and choose your file(s). It stays in your browser (IndexedDB) and is never
uploaded. Or drop it in `public/models/` as `companion.vrm`, `.glb`, `.fbx` or `.obj` (+ `companion.mtl` and textures).

| Format | What works |
|---|---|
| **VRM** (VRoid Studio) | Everything: expressions (happy/sad/angry/relaxed), blinking, lip movement, head follow, arm gestures (heart, hug, kiss, dance) |
| **GLB / glTF** | Animation clips (name them Idle, dance, hug, kiss, heart, gift), head follow (bone named "Head"), ARKit-style morph targets |
| **FBX** | Animation clips and head follow if present (not tested with a real file yet) |
| **OBJ** (+ MTL + textures) | Static mesh: she sways, bounces and turns as one piece. No arms/legs/face animation |

The model is auto-scaled to stand on the platform. If the file is invalid you get a message and the built-in avatar stays.
Check the licence of any model you download before using it.

## Features
- Built-in character restyled: toon (cel) shading with coloured outlines, big anime eyes, pointed bangs, long strands, hoodie with hood/drawstrings/crown emblem, breathing and hair sway.
- UI matching the design mock: sidebar, mood score, quick actions, chat window, reactions, voice dock, notifications.
- Avatar gestures: heart, hug, kiss, dance, gift; expressions per mood; mouth moves while she speaks.
- Memory (name, likes, city), level/XP, customization (hair/outfit colour), settings — saved in this browser only.
- Voice: mic via browser speech recognition (Chrome/Edge); spoken replies via speech synthesis.
- Camera (button in the dock): permission-based, local face tracking; a red dot shows while it's on.

## Privacy and limits
- Camera frames are processed locally and never uploaded or saved. MediaPipe assets and fonts load from public CDNs.
- Voice input uses your browser's speech service. Chat history/memory live in localStorage.
- Premium is a placeholder. Quick-action buttons use canned replies (not Claude).

## v0.9.0 — your animation clips
GLB animation clips are mapped to events in `src/lib/clipMap.js` (edit to taste):
Greeting→hello, Bow→thanks/goodnight, Clapping→"Make Her Happy"/gift, Interact→hug, Backflip/Kick_Spin/Jumping_Jacks→dance (random),
Pushup→workout, Pray→prayer, Meditate→"Calm Her", Kneeling_Tired→held while mood is Sad, Insult→Angry mood.
Name a clip `Idle` for a looping idle; without one she rests in the model's own pose. Root motion is locked so she stays on the platform.
Meshopt-compressed GLBs are supported (`gltf-transform optimize --compress meshopt`).

## v1.0.0
- Quick-action buttons, mood reactions and gifts are answered by Claude when connected (local phrases are the fallback).
- Long-term memory: older chat is folded into a short summary by Claude (`/api/summarize`) and sent with each request. See Memory sheet → "Our story so far".
- Daily streak, 8 achievements, 6 outfits unlocked by level (Customization → Outfits). All stored on this device.
- Not yet tested against the real Anthropic API (only a fake upstream).

## v1.1.0 — voice
- Auto-picks the most natural voice available (Edge "Natural"/"Online", macOS Premium, Google), Egyptian Arabic preferred for Arabic text.
- Settings → Her voice: voice picker, speed, pitch, test button.
- Speech is split into sentences with slight rhythm variation; emoji, *actions* and links are not read aloud.
- Optional `Talking` clip loops while she speaks; `Kiss`/`Blow_Kiss` clips are used for kisses.
- Best free result: open the app in Microsoft Edge.

## v2.0.0 — Glass Prime
- **Design:** frosted-glass theme (`src/glass.css`), time-of-day light in the room (morning / day / dusk / night).
- **Camera mood (opt-in):** tick "Let her notice my mood" in the camera panel (needs face tracking). MediaPipe blendshapes → happy / sad / angry / surprised, all on-device. Claude gets only the word; she checks in when you look sad or upset (max once / 2 min).
- **Memory:** plans you mention ("I have an exam tomorrow", "عندي امتحان بكرة") are remembered and she asks how it went; gentle nudge after 5 quiet minutes.
- **Accounts + sync:** optional email/password (scrypt) on your own server; syncs chat, memory, progress, settings. Stored in `data/users.json`.
- **Deploy:** `npm run build && npm start` serves the app + API on one port. `Dockerfile` included (mount a volume on /app/data, set `AUTH_SECRET`, use HTTPS).
- **Voice:** optional ElevenLabs studio voice via the server (`ELEVENLABS_API_KEY`); browser voices remain the free default.
- **Arabic UI:** switch language in Settings; main screens are translated, text flows right-to-left.
- **Performance:** Settings → Graphics quality → Light.
- **Tests:** `npm test` (13 tests: events, emotion, voice, streak, clips, server parsing).

### Not verified
Real Anthropic and ElevenLabs keys, a real 67 MB model on a phone, real webcam emotion accuracy, an actual cloud deployment.

## Deploying on Vercel (v2.0.1)
`api/*.js` are thin Vercel functions around `server/index.js`; `vercel.json` sets the build. In Vercel → Project → Settings → Environment Variables add `ANTHROPIC_API_KEY` (and optionally `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `MBA_MODEL`), then Redeploy. Accounts/sync are disabled there (serverless has no persistent disk); use Docker/VPS for those.

## OpenRouter (v2.0.3)
Put an `sk-or-…` key in `OPENROUTER_API_KEY` (or `ANTHROPIC_API_KEY`) and optionally `MBA_MODEL` with an id from openrouter.ai/models. Default model: `anthropic/claude-sonnet-4.5`.

## v3.0.0
- **Personality:** Settings → Her personality (name, style, free-text preference) is sent to the AI.
- **Lip-sync:** mouth follows real loudness for the studio voice and word timing for browser voices.
- **Live conversation:** the "Live" chip under the mic keeps listening, answers, and listens again.
- **Reminders:** "remind me to … in 10 minutes / at 5pm" and "ذكرني … بعد ساعة" fire in the app while the tab is open (no push notifications). Good-morning greeting once a day.
- **Games:** rock-paper-scissors, guess the number, would-you-rather (XP + achievements).
- **Rooms:** colour-graded variants of the room photo unlocked by level, or upload your own room image (Customization).
- **Mood chart:** Emotions sheet shows her average mood for the last 7 days.
- `npm test`: 22 tests.

## v3.1.0
Azure Speech voice support (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`); used before ElevenLabs when set. Arabic text uses ar-EG-SalmaNeural, English uses en-US-AvaNeural.

## v3.2.0
Free neural voice via `node-edge-tts` (MIT; unofficial Microsoft Edge endpoint, no key). Used when no ElevenLabs key is set; Azure takes priority if configured. Pauses itself for 10 min after 3 failures. `FREE_VOICE=off` disables it.

## v3.3.0 — never stuck without an AI
Providers are tried in order and the next one answers if one fails: Anthropic → any OpenAI-compatible API (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`: Groq, Google Gemini, Cerebras, Ollama…) → OpenRouter (`OPENROUTER_MODEL`) → OpenRouter free models (`openrouter/free`). A provider that returns "no credit / bad key" is skipped for 5 minutes, a rate-limited one for 30 s. If all fail the app uses the built-in phrase engine. Free tiers have small daily limits and models you cannot choose, so quality (especially Egyptian Arabic) varies.
