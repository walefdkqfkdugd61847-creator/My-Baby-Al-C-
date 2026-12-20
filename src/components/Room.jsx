import { useEffect, useState } from 'react';
// Full-bleed neon bedroom behind the whole app: shelves, plants, posters,
// a glowing crown sign, bokeh string lights and a glossy floor.
const BOKEH = [
  [120, 70, 16, '#ffd9ff'], [210, 110, 10, '#ff8bf0'], [340, 60, 12, '#e8b6ff'], [470, 100, 9, '#ffd9ff'],
  [1020, 70, 14, '#ff9af3'], [1160, 120, 11, '#e8b6ff'], [1300, 80, 15, '#ffd9ff'], [1450, 130, 9, '#ff8bf0'],
  [60, 300, 8, '#e8b6ff'], [1540, 320, 10, '#ffd9ff'], [700, 40, 8, '#ff9af3'], [900, 55, 10, '#e8b6ff'],
];

export function timePhase(d = new Date()) {
  const h = d.getHours();
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export default function Room({ filter = '', src = '' }) {
  const [phase, setPhase] = useState(timePhase());
  useEffect(() => { const t = setInterval(() => setPhase(timePhase()), 60_000); return () => clearInterval(t); }, []);
  return (
    <div className={`room phase-${phase}`} aria-hidden="true">
      <img className="room-photo" src={src || `${import.meta.env.BASE_URL}room.jpg`} style={{ filter: `brightness(.72) saturate(1.1) ${filter}` }} alt="" decoding="async" onLoad={(e) => e.currentTarget.parentElement.classList.add('has-photo')} onError={(e) => e.currentTarget.remove()} />
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="wall" cx="50%" cy="48%" r="75%">
            <stop offset="0" stopColor="#47187a" />
            <stop offset=".45" stopColor="#1d0b33" />
            <stop offset="1" stopColor="#06030c" />
          </radialGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#35165a" />
            <stop offset="1" stopColor="#07030d" />
          </linearGradient>
          <filter id="soft"><feGaussianBlur stdDeviation="5" /></filter>
          <filter id="neon" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <rect width="1600" height="900" fill="url(#wall)" />

        {/* Left shelves with plants and trinkets */}
        <g opacity=".85">
          <rect x="330" y="150" width="250" height="6" fill="#4a2475" />
          <rect x="330" y="310" width="250" height="6" fill="#4a2475" />
          <rect x="330" y="470" width="250" height="6" fill="#4a2475" />
          <rect x="350" y="258" width="34" height="52" rx="4" fill="#2a1346" />
          <rect x="392" y="240" width="26" height="70" rx="4" fill="#33195a" />
          <rect x="426" y="268" width="40" height="42" rx="4" fill="#25103f" />
          <rect x="360" y="410" width="60" height="60" rx="6" fill="#2f1650" />
          <circle cx="520" cy="436" r="26" fill="#d9b25d" opacity=".55" />
          <circle cx="520" cy="436" r="40" fill="#ffd27a" opacity=".12" filter="url(#soft)" />
        </g>
        <g fill="#1f6b4a" opacity=".55">
          <ellipse cx="150" cy="210" rx="46" ry="24" transform="rotate(-25 150 210)" />
          <ellipse cx="200" cy="170" rx="50" ry="22" transform="rotate(20 200 170)" />
          <ellipse cx="120" cy="150" rx="42" ry="20" transform="rotate(-60 120 150)" />
          <ellipse cx="250" cy="215" rx="40" ry="18" transform="rotate(35 250 215)" />
        </g>

        {/* Neon crown sign */}
        <g transform="translate(610 96)" filter="url(#neon)" fill="none" stroke="#e7a6ff" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M0 76L14 6L44 46L72 0L100 46L130 6L144 76Z" />
          <circle cx="14" cy="4" r="3" /><circle cx="72" cy="-3" r="3" /><circle cx="130" cy="4" r="3" />
        </g>

        {/* Posters on the right */}
        <g opacity=".75">
          <rect x="1040" y="120" width="150" height="190" rx="4" fill="#220d3b" stroke="#7b3bc2" strokeWidth="2" />
          <path d="M1065 270L1115 170L1165 270Z" fill="#6f2bb5" opacity=".6" />
          <circle cx="1115" cy="160" r="20" fill="#ff7ae0" opacity=".5" />
          <rect x="1210" y="150" width="110" height="140" rx="4" fill="#1b0b30" stroke="#7b3bc2" strokeWidth="2" />
          <path d="M1230 180h70M1230 200h50M1230 220h62" stroke="#a95bff" strokeWidth="4" strokeLinecap="round" />
        </g>
        <g opacity=".7">
          <rect x="1090" y="430" width="200" height="14" fill="#4a2475" />
          <rect x="1110" y="360" width="46" height="70" rx="4" fill="#2a1346" />
          <rect x="1170" y="384" width="60" height="46" rx="4" fill="#33195a" />
          <rect x="1240" y="340" width="36" height="90" rx="4" fill="#25103f" />
        </g>

        {/* Bokeh string lights */}
        <path d="M0 40Q260 90 520 40T1040 40T1600 40" stroke="#8d4ed0" strokeWidth="1.5" fill="none" opacity=".5" />
        {BOKEH.map(([x, y, r, c], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r * 2.6} fill={c} opacity=".12" filter="url(#soft)" />
            <circle cx={x} cy={y} r={r * 0.55} fill={c} opacity=".9" />
          </g>
        ))}

        {/* Glossy floor with soft reflections */}
        <rect y="690" width="1600" height="210" fill="url(#floor)" />
        <ellipse cx="800" cy="760" rx="560" ry="46" fill="#b13cff" opacity=".18" filter="url(#soft)" />
        <ellipse cx="250" cy="800" rx="220" ry="30" fill="#ff7ae0" opacity=".08" filter="url(#soft)" />
        <ellipse cx="1350" cy="790" rx="220" ry="30" fill="#7a5bff" opacity=".1" filter="url(#soft)" />
      </svg>
      <div className="room-tint" />
      <div className="room-vignette" />
    </div>
  );
}
