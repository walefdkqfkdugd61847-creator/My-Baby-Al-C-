# My Baby AI — v0.6.0

Neon virtual-companion dashboard: 3D avatar, chat, mood, reactions, voice and an optional face-tracking camera.

## Run
1. Node.js 20.19+ (required by Vite 8).
2. `npm install`
3. `npm run dev` and open the localhost URL in Chrome or Edge.

## What's in v0.6.0
- New UI matching the design mock: sidebar, Her Mood (score bar), Quick Actions, chat window, Her Reactions, voice dock, toast, notifications, full screen.
- 3D avatar: long hair, teddy bear, glowing platform, gestures (heart, hug, kiss, dance, gift), happy eyes, mouth moves while she speaks.
- Chat: local phrase engine in English and Arabic (`src/lib/brain.js`) — **not a real AI model**. Swap `reply()` for a real backend later.
- Memory (name, likes, city) and level/XP, saved in this browser only (Memory page can erase it).
- Customization (hair/outfit colour), Settings (name, language, voice replies), Emotions.
- Voice: mic uses the browser's speech recognition (Chrome/Edge); she can speak replies via speech synthesis.
- Camera (button in the dock): unchanged isolated camera + optional face tracking. A red dot shows on the Camera button while the camera is on, even if its panel is hidden.

## Privacy and limits
- Camera needs explicit permission and HTTPS/localhost; frames are processed locally and never uploaded or saved.
- MediaPipe model/WASM load from public CDNs at runtime. Fonts load from Google Fonts.
- Premium is a placeholder (no plans yet). Avatar is procedural 3D, not a sculpted model.
