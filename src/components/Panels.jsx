import { Heart, Star, Flower2, ChevronRight } from 'lucide-react';
import FaceIcon from './FaceIcon.jsx';
import { MOODS } from '../lib/brain.js';
import { useT } from '../lib/i18n.js';


const HEART = 'M50 85C10 55 2 30 18 15 32 2 46 10 50 22 54 10 68 2 82 15 98 30 90 55 50 85Z';

function MoodHeart({ mood }) {
  const happyEyes = mood === 'Happy' || mood === 'Excited';
  return (
    <svg className="mood-heart" viewBox="0 0 100 92" aria-hidden="true">
      <path d={HEART} fill="rgba(255,90,220,.14)" stroke="#ff6be0" strokeWidth="4" strokeLinejoin="round" />
      <g fill="none" stroke="#ffc2f5" strokeWidth="4" strokeLinecap="round">
        {happyEyes && <path d="M32 40q6-8 12 0M56 40q6-8 12 0" />}
        {mood === 'Shy' && <path d="M32 38q6 7 12 0M56 38q6 7 12 0" />}
        {(mood === 'Sad' || mood === 'Angry') && <path d="M38 40v.1M62 40v.1" strokeWidth="7" />}
        {mood === 'Angry' && <path d="M30 31l15 5M70 31l-15 5" />}
        {mood === 'Sad' && <path d="M42 58q8-7 16 0" />}
        {mood === 'Angry' && <path d="M42 58q8-6 16 0" />}
        {(mood === 'Happy' || mood === 'Excited') && <path d="M40 52q10 12 20 0" />}
        {mood === 'Shy' && <path d="M45 54q5 4 10 0" />}
      </g>
    </svg>
  );
}

export function MoodCard({ mood, score }) {
  const t = useT();
  const info = MOODS.find((m) => m.name === mood) || MOODS[0];
  const filled = Math.round(score / 10);
  return (
    <article className="panel mood-card">
      <h3><Heart size={22} fill="currentColor" /> {t('Her Mood')}</h3>
      <div className="mood-inner">
        <MoodHeart mood={mood} />
        <h2>{t(mood)}</h2>
        <p>{t(info.note)} <span className="heart-ico">♡</span></p>
        <div className="segbar" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Mood score">
          {Array.from({ length: 10 }, (_, i) => <span key={i} className={i < filled ? 'on' : ''} />)}
        </div>
        <div className="mood-score"><Star size={18} fill="#ffc83d" color="#ffc83d" /> {t('Mood Score:')} <b>{score}%</b></div>
      </div>
    </article>
  );
}

export function QuickActions({ onAction }) {
  const t = useT();
  const items = [
    ['hug', <Heart key="h" size={30} fill="#ff4fb8" color="#ff4fb8" />, 'Hug Her'],
    ['happy', <Star key="s" size={30} fill="#ffb02e" color="#ffb02e" />, 'Make Her Happy'],
    ['calm', <Flower2 key="f" size={30} color="#d77bff" />, 'Calm Her'],
    ['kiss', <span key="k" className="lips" aria-hidden="true">💋</span>, 'Kiss'],
  ];
  return (
    <article className="panel quick">
      <h3><Heart size={22} fill="currentColor" /> {t('Quick Actions')}</h3>
      <div className="quick-grid">
        {items.map(([kind, icon, label]) => (
          <button key={kind} onClick={() => onAction(kind)}>{icon}<span>{t(label)}</span></button>
        ))}
      </div>
    </article>
  );
}

export function Reactions({ mood, onPick, onMore }) {
  const t = useT();
  return (
    <article className="panel reactions">
      <div className="panel-head">
        <h3><Heart size={22} fill="currentColor" /> {t('Her Reactions')}</h3>
        <button className="more" onClick={onMore}>{t('More')} <ChevronRight size={16} /></button>
      </div>
      <div className="reaction-row">
        {MOODS.map((m) => (
          <button key={m.name} className={mood === m.name ? 'active' : ''} onClick={() => onPick(m.name)} aria-pressed={mood === m.name}>
            <FaceIcon mood={m.name} size={74} />
            <span>{t(m.name)}</span>
          </button>
        ))}
      </div>
    </article>
  );
}
