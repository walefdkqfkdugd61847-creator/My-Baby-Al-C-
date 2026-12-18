// Neon hearts floating around the avatar. A <Burst key={id}/> remount sends a
// fresh bunch rising whenever she reacts to something.
const HeartShape = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 24 22" aria-hidden="true">
    <path
      d="M12 20.5C3 14 1 9.5 2.6 6 4.2 2.7 8.6 2.2 12 6c3.4-3.8 7.8-3.3 9.4 0C23 9.5 21 14 12 20.5Z"
      fill="rgba(255,90,220,.18)" stroke="#ff6be0" strokeWidth="1.6" strokeLinejoin="round"
    />
  </svg>
);

const STATIC = [
  { l: '24%', t: '16%', s: 34, d: 0 }, { l: '34%', t: '9%', s: 28, d: 0.6 },
  { l: '67%', t: '8%', s: 42, d: 0.3 }, { l: '77%', t: '24%', s: 36, d: 1.1 },
  { l: '20%', t: '32%', s: 30, d: 0.9 }, { l: '29%', t: '23%', s: 18, d: 1.5 },
  { l: '73%', t: '14%', s: 20, d: 1.8 },
];

export function Hearts() {
  return (
    <div className="hearts" aria-hidden="true">
      {STATIC.map((h, i) => (
        <HeartShape key={i} className="heart-float" style={{ left: h.l, top: h.t, width: h.s, animationDelay: `${h.d}s` }} />
      ))}
    </div>
  );
}

export function Burst() {
  return (
    <div className="hearts burst" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <HeartShape
          key={i}
          className="heart-rise"
          style={{ left: `${30 + ((i * 37) % 42)}%`, width: 16 + ((i * 7) % 20), animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </div>
  );
}
