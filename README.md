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
