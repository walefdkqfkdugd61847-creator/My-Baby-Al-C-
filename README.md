# My Baby AI — v0.7.0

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
Drop a `.glb` at `public/models/companion.glb` (see `public/models/README.txt`). It is scaled and placed on the
platform automatically, plays Idle/gesture clips if present, follows your face via a "Head" bone and uses
ARKit/VRM-style morph targets for smile, blink and lip-sync. Without it, the built-in avatar is used.

## Features
- UI matching the design mock: sidebar, mood score, quick actions, chat window, reactions, voice dock, notifications.
- Avatar gestures: heart, hug, kiss, dance, gift; expressions per mood; mouth moves while she speaks.
- Memory (name, likes, city), level/XP, customization (hair/outfit colour), settings — saved in this browser only.
- Voice: mic via browser speech recognition (Chrome/Edge); spoken replies via speech synthesis.
- Camera (button in the dock): permission-based, local face tracking; a red dot shows while it's on.

## Privacy and limits
- Camera frames are processed locally and never uploaded or saved. MediaPipe assets and fonts load from public CDNs.
- Voice input uses your browser's speech service. Chat history/memory live in localStorage.
- Premium is a placeholder. Quick-action buttons use canned replies (not Claude).
