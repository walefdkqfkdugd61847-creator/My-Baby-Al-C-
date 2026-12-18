// Small hand-drawn SVG portrait of the companion for each mood.
// Used in the reactions row, chat avatars and the profile badge.
const SKIN = '#ffd8d0';
const INK = '#3b1a2f';
const line = { fill: 'none', stroke: INK, strokeWidth: 3.4, strokeLinecap: 'round' };

const FACES = {
  Happy: (
    <>
      <path d="M30 54q7-9 14 0M56 54q7-9 14 0" {...line} />
      <path d="M41 66q9 12 18 0z" fill="#c2456b" />
    </>
  ),
  Excited: (
    <>
      <ellipse cx="37" cy="55" rx="5.5" ry="7" fill={INK} />
      <ellipse cx="63" cy="55" rx="5.5" ry="7" fill={INK} />
      <circle cx="35.5" cy="52.5" r="2" fill="#fff" />
      <circle cx="61.5" cy="52.5" r="2" fill="#fff" />
      <path d="M39 66q11 15 22 0z" fill="#c2456b" />
      <path d="M17 24l2.2 5.5 5.5 2.2-5.5 2.2L17 39.5l-2.2-5.6-5.5-2.2 5.5-2.2z" fill="#ffd54a" />
      <path d="M84 20l1.8 4.4 4.4 1.8-4.4 1.8L84 32.4l-1.8-4.4-4.4-1.8 4.4-1.8z" fill="#ffd54a" />
    </>
  ),
  Shy: (
    <>
      <path d="M30 54q7 8 14 0M56 54q7 8 14 0" {...line} />
      <path d="M45 68q5 4 10 0" {...line} strokeWidth={3} />
      <ellipse cx="28" cy="64" rx="8" ry="5" fill="#ff7aa8" opacity=".75" />
      <ellipse cx="72" cy="64" rx="8" ry="5" fill="#ff7aa8" opacity=".75" />
    </>
  ),
  Sad: (
    <>
      <ellipse cx="37" cy="57" rx="4.5" ry="5.5" fill={INK} />
      <ellipse cx="63" cy="57" rx="4.5" ry="5.5" fill={INK} />
      <circle cx="35.6" cy="55" r="1.7" fill="#fff" />
      <circle cx="61.6" cy="55" r="1.7" fill="#fff" />
      <path d="M29 50l14-4M71 50l-14-4" {...line} strokeWidth={2.6} />
      <path d="M43 72q7-7 14 0" {...line} />
      <path d="M33 64q-4 8 0 10q4-2 0-10zM67 64q-4 8 0 10q4-2 0-10z" fill="#6ec6ff" />
    </>
  ),
  Angry: (
    <>
      <ellipse cx="37" cy="58" rx="4.3" ry="3.6" fill={INK} />
      <ellipse cx="63" cy="58" rx="4.3" ry="3.6" fill={INK} />
      <path d="M28 47l17 6M72 47l-17 6" {...line} strokeWidth={3.8} />
      <path d="M42 72q8-7 16 0" {...line} />
      <g stroke="#ff3b4d" strokeWidth="3" strokeLinecap="round"><path d="M74 14v11M83 14v11M71 17.5h15M71 22h15" /></g>
    </>
  ),
};

export default function FaceIcon({ mood = 'Happy', size = 40, hair = '#2b1521', className = '' }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`face-icon ${className}`}
      role="img"
      aria-label={mood}
    >
      <ellipse cx="50" cy="52" rx="42" ry="46" fill={hair} />
      <ellipse cx="50" cy="58" rx="29" ry="28" fill={SKIN} />
      <path d="M19 60C12 18 88 18 81 60C73 42 62 36 50 38C38 36 27 42 19 60Z" fill={hair} />
      {mood !== 'Shy' && (
        <>
          <ellipse cx="29" cy="65" rx="6" ry="3.6" fill="#ff8fb4" opacity=".55" />
          <ellipse cx="71" cy="65" rx="6" ry="3.6" fill="#ff8fb4" opacity=".55" />
        </>
      )}
      {FACES[mood] || FACES.Happy}
    </svg>
  );
}
