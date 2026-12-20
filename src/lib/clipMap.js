// Which animation clip of a custom GLB/FBX plays for which event.
// Names are matched loosely: case, spaces and punctuation are ignored, and a clip like
// "Armature|Backflip" matches "backflip". Edit the lists below to change the behaviour.
//
// Event keys come from the app (chat replies, buttons, mood):
//   dance, hug, kiss, heart, gift, greet, thanks, pray, workout, calm
// Mood keys play when her mood changes (Sad holds the last frame until the mood changes).
export const CLIP_MAP = {
  idle: ['idle', 'standing', 'breath', 'default'],
  greet: ['greeting', 'wave', 'hello'],
  heart: ['greeting', 'clapping'],
  thanks: ['bow'],
  talk: ['talking', 'talk', 'speak'],
  kiss: ['kiss', 'blowkiss', 'bow', 'greeting'],
  gift: ['clapping', 'bow'],
  hug: ['interact', 'hug', 'greeting'],
  dance: ['jumpingjacks', 'kickspin', 'backflip', 'dance'], // one of these, at random
  pray: ['pray'],
  workout: ['pushup', 'jumpingjacks'],
  calm: ['meditate'],
  // mood driven
  Sad: ['kneelingtired'],
  Angry: ['insult', 'kickspin'],
  Shy: ['bow'],
  Excited: ['clapping', 'jumpingjacks'],
};

// Moods whose clip is held (clamped on its last frame) until the mood changes.
export const HOLD_MOODS = ['Sad'];

export const normClipName = (name = '') => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// clips: [{ norm, clip }]. Returns the clip to play for `key`, or null.
export function pickClip(clips, key) {
  const wanted = CLIP_MAP[key];
  if (!wanted) return null;
  const found = wanted.map((w) => clips.find((c) => c.norm.includes(w))).filter(Boolean);
  if (!found.length) return null;
  return key === 'dance' ? found[Math.floor(Math.random() * found.length)].clip : found[0].clip;
}

// Models exported with root motion would walk away from the platform: keep the hips
// where they started on X/Z (vertical motion such as jumps and flips is kept).
export function lockRootMotion(clip) {
  for (const track of clip.tracks) {
    if (!/(^|[.:|_/])(hips|pelvis|root)\.position$/i.test(track.name)) continue;
    const v = track.values;
    const x0 = v[0], z0 = v[2];
    for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
}
