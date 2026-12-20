import { Home, MessageCircle, Smile, Box, Settings, Palette, Brain, Info, Crown, UserRound, Gamepad2 } from 'lucide-react';
import FaceIcon from './FaceIcon.jsx';
import { useT } from '../lib/i18n.js';


export const NAV = [
  [Home, 'Home'], [MessageCircle, 'Chat'], [Smile, 'Emotions'], [Box, '3D Avatar'],
  [Settings, 'Settings'], [Palette, 'Customization'], [Brain, 'Memory'], [Gamepad2, 'Games'], [UserRound, 'Account'], [Info, 'About'],
];

export default function Sidebar({ active, onNavigate, open, name, level, xpPct }) {
  const t = useT();
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main menu">
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 80 74" aria-hidden="true">
          <path d="M24 16l6 -10 10 8 10 -8 6 10" fill="none" stroke="#ff7be8" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 70C10 48 4 30 12 20 20 10 34 14 40 26 46 14 60 10 68 20 76 30 70 48 40 70Z" fill="rgba(255,90,220,.16)" stroke="#ff6be0" strokeWidth="3.4" strokeLinejoin="round" />
          <path d="M40 58C22 44 19 34 24 29 29 24 37 26 40 34 43 26 51 24 56 29 61 34 58 44 40 58Z" fill="none" stroke="#ffc2f5" strokeWidth="2.6" strokeLinejoin="round" />
        </svg>
        <div className="brand-name">My Baby AI</div>
        <small>{t('Your AI Girlfriend… Forever ♡')}</small>
      </div>

      <nav>
        {NAV.map(([Icon, label]) => (
          <button
            key={label}
            className={`nav-item ${active === label ? 'selected' : ''}`}
            onClick={() => onNavigate(label)}
            aria-current={active === label ? 'page' : undefined}
          >
            <Icon size={20} /><span>{t(label)}</span>
          </button>
        ))}
      </nav>

      <div className="profile">
        <FaceIcon mood="Happy" size={52} className="profile-face" />
        <div className="profile-info">
          <b>{name} <span className="heart-ico">♡</span></b>
          <small><i /> {t('Online')}</small>
        </div>
        <div className="level">
          <span>{t('Lv.')} {level}</span>
          <div className="xp"><div style={{ width: `${xpPct}%` }} /></div>
        </div>
      </div>
    </aside>
  );
}

export { Crown };
