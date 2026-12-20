// Streak, achievements and unlockable outfits. Everything is stored on this device only.
export const OUTFITS = [
  { id: 'black', name: 'Black hoodie', color: '#1c1426', level: 1 },
  { id: 'pink', name: 'Sakura pink', color: '#c2457f', level: 3 },
  { id: 'blue', name: 'Ocean blue', color: '#2a5fc4', level: 5 },
  { id: 'mint', name: 'Mint breeze', color: '#2fa58a', level: 8 },
  { id: 'gold', name: 'Royal gold', color: '#b8892b', level: 12 },
  { id: 'crimson', name: 'Crimson night', color: '#8c1c33', level: 16 },
];

export const ACHIEVEMENTS = [
  { id: 'first', icon: '💬', title: 'First words', desc: 'Send your first message', test: (s) => s.sent >= 1 },
  { id: 'chatty', icon: '🗣️', title: 'Chatterbox', desc: 'Send 50 messages', test: (s) => s.sent >= 50 },
  { id: 'hugger', icon: '🤗', title: 'Big hugger', desc: 'Give 10 hugs', test: (s) => s.hugs >= 10 },
  { id: 'giver', icon: '🎁', title: 'Gift giver', desc: 'Send 5 gifts', test: (s) => s.gifts >= 5 },
  { id: 'player', icon: '🎮', title: 'Player two', desc: 'Play 5 games', test: (s) => s.games >= 5 },
  { id: 'winner', icon: '🏆', title: 'Lucky streak', desc: 'Win 3 games', test: (s) => s.wins >= 3 },
  { id: 'streak3', icon: '🔥', title: 'Three days together', desc: '3-day streak', test: (s) => s.best >= 3 },
  { id: 'streak7', icon: '🌟', title: 'A whole week', desc: '7-day streak', test: (s) => s.best >= 7 },
  { id: 'lvl5', icon: '💜', title: 'Getting close', desc: 'Reach level 5', test: (s, lvl) => lvl >= 5 },
  { id: 'lvl10', icon: '👑', title: 'Soulmates', desc: 'Reach level 10', test: (s, lvl) => lvl >= 10 },
];

export const EMPTY_STATS = { streak: 0, best: 0, lastDay: '', sent: 0, hugs: 0, gifts: 0, games: 0, wins: 0, done: [] };

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function tickStreak(s, now = new Date()) {
  const today = dayKey(now);
  if (s.lastDay === today) return s;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  const streak = s.lastDay === dayKey(y) ? s.streak + 1 : 1;
  return { ...s, streak, best: Math.max(s.best, streak), lastDay: today };
}

export const ROOMS = [
  { id: 'violet', name: 'Violet night', level: 1, filter: '' },
  { id: 'rose', name: 'Rose glow', level: 3, filter: 'hue-rotate(-38deg) saturate(1.15)' },
  { id: 'ocean', name: 'Ocean neon', level: 6, filter: 'hue-rotate(70deg) saturate(1.1)' },
  { id: 'sunset', name: 'Sunset', level: 9, filter: 'hue-rotate(-95deg) saturate(1.3) brightness(1.1)' },
  { id: 'midnight', name: 'Midnight', level: 13, filter: 'saturate(.55) brightness(.75)' },
];
