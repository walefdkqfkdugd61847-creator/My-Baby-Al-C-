// Turns MediaPipe face blendshape scores (0..1) into a coarse emotion label.
// Runs fully in the browser; nothing is uploaded. It is a rough guess, not a diagnosis.
const get = (list, name) => list.find((c) => c.categoryName === name)?.score ?? 0;

export function classifyEmotion(categories) {
  if (!categories?.length) return { emotion: 'neutral', score: 0 };
  const g = (n) => get(categories, n);
  const smile = (g('mouthSmileLeft') + g('mouthSmileRight')) / 2;
  const frown = (g('mouthFrownLeft') + g('mouthFrownRight')) / 2;
  const browDown = (g('browDownLeft') + g('browDownRight')) / 2;
  const browUp = g('browInnerUp');
  const outerUp = (g('browOuterUpLeft') + g('browOuterUpRight')) / 2;
  const jaw = g('jawOpen');
  const eyeWide = (g('eyeWideLeft') + g('eyeWideRight')) / 2;
  const squint = (g('eyeSquintLeft') + g('eyeSquintRight')) / 2;
  const press = (g('mouthPressLeft') + g('mouthPressRight')) / 2;
  const sneer = (g('noseSneerLeft') + g('noseSneerRight')) / 2;

  const scores = {
    happy: smile * 1.6 + squint * 0.3,
    surprised: jaw * 0.9 + eyeWide * 0.8 + outerUp * 0.5 + browUp * 0.3 - smile * 0.5,
    sad: frown * 1.3 + browUp * 0.9 + g('mouthShrugLower') * 0.3 - smile,
    angry: browDown * 1.1 + sneer * 0.8 + press * 0.6 - smile,
  };
  let best = 'neutral', top = 0.38; // below this, call it neutral
  for (const [k, v] of Object.entries(scores)) if (v > top) { best = k; top = v; }
  return { emotion: best, score: Math.min(1, top) };
}

// Majority vote over the last N frames so one odd frame can't flip the result.
export function makeSmoother(size = 9) {
  const buf = [];
  return (emotion) => {
    buf.push(emotion);
    if (buf.length > size) buf.shift();
    const counts = {};
    for (const e of buf) counts[e] = (counts[e] || 0) + 1;
    const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return n >= Math.ceil(size * 0.55) ? top : null; // null = not stable yet
  };
}

export const EMOTION_EMOJI = { happy: '😊', sad: '😢', angry: '😠', surprised: '😮', neutral: '😐' };
