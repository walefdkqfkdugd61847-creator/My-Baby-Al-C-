import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Avatar3D from './Avatar3D.jsx';
import CameraPanel from './CameraPanel.jsx';
import Room from './components/Room.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import Dock from './components/Dock.jsx';
import { Hearts, Burst } from './components/Hearts.jsx';
import { MoodCard, QuickActions, Reactions } from './components/Panels.jsx';
import { Toasts, Sheet } from './components/Overlays.jsx';
import { GamesSheet } from './components/Games.jsx';
import { gameLine } from './lib/games.js';
import { CustomizeSheet, SettingsSheet, MemorySheet, EmotionsSheet, AboutSheet, AccountSheet } from './components/Sheets.jsx';
import { usePersisted, uid, clamp } from './lib/store.js';
import { useSpeech } from './lib/useSpeech.js';
import { checkServer, askAI, summarizeAI } from './lib/ai.js';
import { dayKey } from './lib/events.js';
import { extractEvents, dueFollowUps, eventsForPrompt, followUpLine, idleLine, parseReminder, dueReminders, reminderConfirm, reminderFire, greetingFor } from './lib/events.js';
import * as account from './lib/account.js';
import { I18nContext, makeT } from './lib/i18n.js';
import glassCss from './glass.css?inline';
import { ROOMS, ACHIEVEMENTS, EMPTY_STATS, tickStreak } from './lib/progress.js';
import { loadSavedModel, saveModel, clearSavedModel, filesToEntries, saveRoom, loadRoom, clearRoom } from './lib/modelStore.js';
import { MOOD_SCORE, GIFTS, reply, actionReply, reactionReply, giftReply, extractFacts, isArabic } from './lib/brain.js';
import { X } from 'lucide-react';

const DEFAULTS = { name: 'Mohamed', lang: 'en-US', voiceReplies: true, hair: '#17101f', outfit: '#1c1426', voiceName: '', voiceRate: 1, voicePitch: 1.05, emotionAware: false, premiumVoice: true, quality: 'high', theme: 'neon', herName: '', herStyle: 'caring', herNote: '', room: 'violet' };
const personaOf = (s) => ({ name: s.herName, style: s.herStyle, note: s.herNote });
const WELCOME = [{ id: 'welcome', from: 'avatar', text: 'Hi my love! 💗 How are you today? 😊' }];
const NOTIFS = [
  { id: 'n1', icon: '💜', title: 'Welcome back!', body: 'She missed you.', read: false },
  { id: 'n2', icon: '🔒', title: 'Camera stays private', body: 'It only starts when you press Camera, and never uploads.', read: false },
  { id: 'n3', icon: '💡', title: 'Try saying “my name is …”', body: 'She will remember it in Memory.', read: false },
];
const SHEETS = ['Emotions', 'Settings', 'Customization', 'Memory', 'About', 'Account', 'Games'];
const SHEET_TITLES = { Emotions: 'Her Emotions', Settings: 'Settings', Customization: 'Customization', Memory: 'Memory', About: 'About', Account: 'Account & sync', Games: 'Games' };

export default function App() {
  const [stored, setSettings] = usePersisted('mba.settings', DEFAULTS);
  const settings = useMemo(() => ({ ...DEFAULTS, ...stored }), [stored]);
  const [messages, setMessages] = usePersisted('mba.messages', WELCOME);
  const [memory, setMemory] = usePersisted('mba.memory', []);
  const [xp, setXp] = usePersisted('mba.xp', 0);
  const [events, setEvents] = usePersisted('mba.events', []);
  const [moodstats, setMoodstats] = usePersisted('mba.moodstats', {});
  const [reminders, setReminders] = usePersisted('mba.reminders', []);
  const [summary, setSummary] = usePersisted('mba.summary', { text: '', lastId: '' });
  const [storedStats, setStats] = usePersisted('mba.stats', EMPTY_STATS);
  const stats = useMemo(() => ({ ...EMPTY_STATS, ...storedStats }), [storedStats]);

  const [view, setView] = useState('Home');
  const [sheet, setSheet] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mood, setMood] = useState('Happy');
  const [score, setScore] = useState(98);
  const [typing, setTyping] = useState(false);
  const [action, setAction] = useState(null);
  const [facePose, setFacePose] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [chatUi, setChatUi] = useState({ min: false, max: false, closed: false });
  const [notifs, setNotifs] = useState(NOTIFS);
  const [toasts, setToasts] = useState([]);
  const [aiOn, setAiOn] = useState(false);
  const [ttsOn, setTtsOn] = useState(false);
  const [accountsOn, setAccountsOn] = useState(true);
  const [modelEntries, setModelEntries] = useState(null);
  const [modelInfo, setModelInfo] = useState({ kind: null, error: '' });
  const timers = useRef([]);
  const messagesRef = useRef(messages);
  const aiWarned = useRef(false);
  const voiceWarned = useRef(false);
  const summarizing = useRef(false);
  const viewerRef = useRef('');
  const lastActiveRef = useRef(Date.now());
  const lastNudgeRef = useRef(0);
  const lastCareRef = useRef(0);
  const summaryRef = useRef(summary);
  useEffect(() => { summaryRef.current = summary; }, [summary]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const lang = settings.lang.startsWith('ar') ? 'ar' : 'en';
  // Two looks: 'neon' (the original reference design) and 'glass' (frosted overlay on top of it).
  useEffect(() => {
    let el = document.getElementById('theme-glass');
    if (settings.theme === 'glass') {
      if (!el) { el = document.createElement('style'); el.id = 'theme-glass'; document.head.appendChild(el); }
      el.textContent = glassCss;
    } else el?.remove();
  }, [settings.theme]);
  const i18n = useMemo(() => ({ lang, t: makeT(lang) }), [lang]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.classList.toggle('lang-ar', lang === 'ar'); }, [lang]);

  const toast = useCallback((title, body, kind, ms = 4500) => {
    const id = uid();
    setToasts((t) => [...t.slice(-2), { id, title, body, kind }]);
    const h = setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms);
    timers.current.push(h);
  }, []);
  const closeToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  useEffect(() => {
    toast('Connected Successfully!', 'Your AI companion is ready ♡', '', 6000);
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, [toast]);

  // ---- Effects of a reply on mood / level / animation ----
  const applyEffect = useCallback((r) => {
    if (r.mood) {
      setMood(r.mood);
      setScore((s) => clamp(Math.round(s + (MOOD_SCORE[r.mood] - s) * 0.6 + (r.delta || 0)), 5, 100));
    } else if (r.delta) {
      setScore((s) => clamp(s + r.delta, 5, 100));
    }
    if (r.action) setAction({ type: r.action, id: uid() });
    setXp((x) => x + (r.xp ?? 6));
  }, [setXp]);

  const speech = useSpeech({
    lang: settings.lang,
    voiceName: settings.voiceName,
    rate: settings.voiceRate,
    pitch: settings.voicePitch,
    premium: ttsOn && settings.premiumVoice,
    onVoiceError: (msg) => { if (!voiceWarned.current) { voiceWarned.current = true; toast('Studio voice problem', msg, 'warn', 14000); } },
    onResult: (t) => send(t),
  });

  const pushAvatar = useCallback((r) => {
    setMessages((m) => [...m.slice(-80), { id: uid(), from: 'avatar', text: r.text }]);
    applyEffect(r);
    if (settings.voiceReplies) speech.speak(r.text);
  }, [applyEffect, setMessages, settings.voiceReplies, speech]);

  const respondLater = useCallback((r) => {
    setTyping(true);
    const h = setTimeout(() => { setTyping(false); pushAvatar(r); }, 600 + Math.random() * 500);
    timers.current.push(h);
  }, [pushAvatar]);

  function send(raw) {
    const text = raw.trim();
    if (!text) return;
    setMessages((m) => [...m.slice(-80), { id: uid(), from: 'user', text }]);
    const facts = extractFacts(text);
    if (facts.length) {
      setMemory((old) => {
        const keys = new Set(facts.map((f) => f.key));
        return [...old.filter((o) => !keys.has(o.key)), ...facts.map(({ key, text: t }) => ({ key, text: t }))];
      });
      const nm = facts.find((f) => f.key === 'name');
      if (nm) setSettings((s) => ({ ...s, name: nm.value }));
    }
    setStats((s) => ({ ...s, sent: s.sent + 1 }));
    lastActiveRef.current = Date.now();
    const rem = parseReminder(text);
    if (rem) {
      setReminders((old) => [...old, rem].slice(-10));
      respondLater({ text: reminderConfirm(rem, { lang: isArabic(text) ? 'ar' : 'en' }), mood: 'Happy', delta: 2 });
      return;
    }
    const found = extractEvents(text);
    if (found.length) setEvents((old) => [...old.filter((o) => o.id !== found[0].id), found[0]].slice(-12));
    const name = facts.find((f) => f.key === 'name')?.value || settings.name;
    const local = () => reply(text, { name });
    if (!aiOn) { respondLater(local()); return; }

    setTyping(true);
    askAI({
      messages: [...messagesRef.current, { from: 'user', text }],
      name,
      memory: [...memory.map((m) => m.text), ...facts.map((f) => f.text)],
      summary: summary.text,
      viewer: viewerRef.current || undefined,
      events: eventsForPrompt(events),
      persona: personaOf(settings),
    })
      .then((r) => { setTyping(false); pushAvatar({ ...r, xp: 6 }); })
      .catch((e) => {
        setTyping(false);
        pushAvatar(local());
        if (!aiWarned.current) {
          aiWarned.current = true;
          toast('AI is offline', e?.message || 'Using the built-in phrases for now.', 'warn', 12000);
        }
      });
  }

  // Button taps: Claude writes a fresh line when it is connected; the phrase engine is the fallback.
  // The fallback's mood/gesture are kept so the buttons always do something visible.
  function react(event, fallback) {
    if (!aiOn) { respondLater(fallback); return; }
    setTyping(true);
    askAI({
      messages: messagesRef.current,
      name: settings.name,
      memory: memory.map((m) => m.text),
      summary: summary.text,
      event,
      persona: personaOf(settings),
    })
      .then((r) => { setTyping(false); pushAvatar({ ...r, mood: r.mood || fallback.mood, action: r.action || fallback.action, xp: 6 }); })
      .catch(() => { setTyping(false); pushAvatar(fallback); });
  };
  const quick = (kind) => {
    if (kind === 'hug') setStats((s) => ({ ...s, hugs: s.hugs + 1 }));
    react(`the user pressed the ${kind} action button`, actionReply(kind, { name: settings.name, lang }));
  };
  // Webcam mood (opt-in, computed locally). She comforts you when you look sad/upset for a while.
  const onViewerEmotion = (emotion) => {
    viewerRef.current = emotion;
    const now = Date.now();
    if ((emotion === 'sad' || emotion === 'angry') && now - lastCareRef.current > 120_000 && !typing) {
      lastCareRef.current = now;
      react(
        `the user's face looks ${emotion} on camera. Gently check in on them`,
        actionReply(emotion === 'sad' ? 'hug' : 'calm', { name: settings.name, lang }),
      );
    }
  };
  const pickMood = (name) => react(`the user told her to feel ${name}`, reactionReply(name, { lang }));
  const gameDone = (game, result) => {
    setStats((s) => ({ ...s, games: s.games + 1, wins: s.wins + (result === 'win' ? 1 : 0) }));
    const label = { rps: 'rock paper scissors', guess: 'guess the number', wyr: 'would you rather' }[game];
    react(`the user just played ${label} with her (result for the user: ${result}). React playfully in one short line`, { text: gameLine(game, result, { name: settings.name, lang }), mood: result === 'win' ? 'Shy' : 'Excited', delta: 2, xp: 10 });
  };
  const sendGift = () => {
    const gift = GIFTS[Math.floor(Math.random() * GIFTS.length)];
    toast(`You sent ${gift.en} ${gift.emoji}`, 'She loved it!');
    setStats((s) => ({ ...s, gifts: s.gifts + 1 }));
    react(`the user sent her a gift: ${gift.en}`, giftReply(gift, { name: settings.name, lang }));
  };

  // ---- Voice ----
  // ---- Live conversation: keep listening, and listen again after she finishes speaking ----
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!live || !speech.supported || speech.listening || speech.speaking || typing) return undefined;
    const h = setTimeout(() => speech.start(), 900); // short gap so she never hears her own voice
    return () => clearTimeout(h);
  }, [live, speech.supported, speech.listening, speech.speaking, typing]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleLive = () => {
    if (!speech.supported) { toast('Voice input unavailable', 'This browser has no speech recognition. Try Chrome or Edge.', 'warn'); return; }
    if (live) { setLive(false); speech.stop(); toast('Live conversation off', ''); }
    else { setLive(true); if (!settings.voiceReplies) setSettings((s) => ({ ...s, voiceReplies: true })); toast('Live conversation on', 'Just talk — she answers and listens again.'); }
  };
  const onMic = () => {
    if (!speech.supported) {
      toast('Voice input unavailable', 'This browser has no speech recognition. Try Chrome or Edge.', 'warn');
      return;
    }
    speech.cancelSpeak();
    if (speech.listening) speech.stop(); else speech.start();
  };
  useEffect(() => {
    loadSavedModel().then((e) => { if (e?.length) setModelEntries(e); });
  }, []);

  useEffect(() => {
    let alive = true;
    checkServer().then((h) => {
      if (!alive) return;
      const ok = Boolean(h.ai);
      setAiOn(ok);
      setTtsOn(Boolean(h.tts));
      if (h.accounts === false) setAccountsOn(false);
      if (ok) toast('Claude is connected', 'She can now chat about anything ♡', '', 5000);
    });
    return () => { alive = false; };
  }, [toast]);

  useEffect(() => {
    if (speech.error) { toast('Voice problem', speech.error, 'warn'); setLive(false); }
  }, [speech.error, toast]);
  const toggleVoice = () => {
    if (settings.voiceReplies) speech.cancelSpeak();
    setSettings((s) => ({ ...s, voiceReplies: !s.voiceReplies }));
  };

  // ---- Navigation ----
  const navigate = (label) => {
    setMenuOpen(false);
    if (SHEETS.includes(label)) { setSheet(label); return; }
    setView(label);
    if (label === 'Chat') setChatUi((u) => ({ ...u, closed: false, min: false }));
  };

  const pickModel = async (fileList) => {
    if (!fileList?.length) return;
    toast('Loading your character…', 'Large files can take several seconds.', '', 6000);
    const entries = await filesToEntries(fileList);
    setModelInfo({ kind: null, error: '' });
    setModelEntries(entries);
    if (!(await saveModel(entries))) toast('Model not saved', 'It works now but will be forgotten when you close the tab.', 'warn');
  };
  const removeModel = async () => {
    await clearSavedModel();
    setModelEntries(null);
    setModelInfo({ kind: null, error: '' });
  };

  const level = 1 + Math.floor(xp / 100);

  // Custom room image from this device
  const [roomUrl, setRoomUrl] = useState('');
  useEffect(() => {
    let url = '';
    loadRoom().then((f) => { if (f) { url = URL.createObjectURL(f); setRoomUrl(url); } });
    return () => { if (url) URL.revokeObjectURL(url); };
  }, []);
  const pickRoom = async (fileList) => {
    const f = fileList?.[0];
    if (!f || !f.type.startsWith('image/')) { toast('Room image', 'Please choose an image file.', 'warn'); return; }
    if (f.size > 12_000_000) { toast('Room image', 'That image is too large (max 12 MB).', 'warn'); return; }
    await saveRoom(f);
    setRoomUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(f); });
  };
  const removeRoom = async () => { await clearRoom(); setRoomUrl((old) => { if (old) URL.revokeObjectURL(old); return ''; }); };

  // ---- Daily streak ----
  useEffect(() => { setStats((s) => tickStreak({ ...EMPTY_STATS, ...s })); }, [setStats]);

  // ---- Achievements ----
  useEffect(() => {
    const fresh = ACHIEVEMENTS.filter((a) => !stats.done.includes(a.id) && a.test(stats, level));
    if (!fresh.length) return;
    setStats((s) => ({ ...s, done: [...new Set([...s.done, ...fresh.map((a) => a.id)])] }));
    fresh.forEach((a) => toast(`Achievement unlocked ${a.icon}`, a.title, '', 6000));
  }, [stats, level, setStats, toast]);

  // ---- Long-term memory: fold older messages into a short summary (Claude only) ----
  useEffect(() => {
    if (!aiOn || summarizing.current || typing) return;
    const all = messages.filter((m) => m.id !== 'welcome');
    const older = all.slice(0, -10);
    const from = older.findIndex((m) => m.id === summaryRef.current.lastId);
    const fresh = older.slice(from + 1);
    if (fresh.length < 12) return;
    summarizing.current = true;
    summarizeAI({ messages: fresh, summary: summaryRef.current.text })
      .then((text) => { if (text) setSummary({ text, lastId: fresh[fresh.length - 1].id }); })
      .catch(() => {})
      .finally(() => { summarizing.current = false; });
  }, [messages, aiOn, typing, setSummary]);

  const latest = useRef({});
  latest.current = { settings, lang, typing, react };

  // ---- Proactive: follow up on plans (once on load) and a gentle nudge when you go quiet ----
  const followed = useRef(false);
  const pushAvatarRef = useRef(pushAvatar);
  useEffect(() => { pushAvatarRef.current = pushAvatar; });
  useEffect(() => {
    if (followed.current) return;
    const due = dueFollowUps(events);
    if (!due.length) return;
    followed.current = true;
    // Not cancelled on re-render on purpose: pushAvatar changes identity often, so go through a ref.
    setTimeout(() => {
      const e = due[0];
      setEvents((old) => old.map((o) => (o.id === e.id ? { ...o, asked: true } : o)));
      pushAvatarRef.current({ text: followUpLine(e, { name: settings.name, lang }), mood: 'Shy', delta: 2 });
    }, 4500);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      const L = latest.current;
      if (document.hidden || L.typing) return;
      if (now - lastActiveRef.current < 5 * 60_000 || now - lastNudgeRef.current < 20 * 60_000) return;
      lastNudgeRef.current = now;
      lastActiveRef.current = now;
      L.react('the user has been quiet for a while. Send one short, warm, non-pushy message', { text: idleLine({ name: L.settings.name, lang: L.lang }), mood: 'Happy' });
    }, 30_000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Account + cloud sync (optional) ----
  const [auth, setAuthState] = useState(() => account.getAuth());
  const [syncMsg, setSyncMsg] = useState('');
  const snapshot = useMemo(() => ({ settings, messages, memory, xp, summary, stats, events, reminders, moodstats }), [settings, messages, memory, xp, summary, stats, events, reminders, moodstats]);
  const snapRef = useRef(snapshot);
  useEffect(() => { snapRef.current = snapshot; }, [snapshot]);
  const pulled = useRef(false);

  const applyRemote = (state) => {
    for (const k of account.SYNC_KEYS) if (k in state) { try { localStorage.setItem(`mba.${k}`, JSON.stringify(state[k])); } catch { /* ignore */ } }
    window.location.reload(); // simplest way to make every hook re-read its stored value
  };
  const signOut = () => { account.setAuth(null); setAuthState(null); pulled.current = false; setSyncMsg('Signed out.'); };
  const onAuthError = (e) => {
    if (e.status === 401) { signOut(); toast('Signed out', 'Please sign in again.', 'warn'); }
    else setSyncMsg(e.message);
  };
  const doAuth = async (mode, email, password) => {
    setSyncMsg('Working…');
    try {
      const r = await (mode === 'register' ? account.register : account.login)(email, password);
      const a = { token: r.token, email: r.email };
      account.setAuth(a); setAuthState(a); pulled.current = false;
      setSyncMsg(`Signed in as ${r.email}.`);
    } catch (e) { setSyncMsg(e.message); }
  };
  // First sync after sign-in: a fresh device takes the cloud copy, an in-use device uploads its own.
  useEffect(() => {
    if (!auth || pulled.current) return;
    pulled.current = true;
    account.pull(auth.token).then((r) => {
      if (r.state && account.isFresh(snapRef.current)) applyRemote(r.state);
      else return account.push(auth.token, snapRef.current).then(() => setSyncMsg('Synced.'));
    }).catch(onAuthError);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);
  // Then upload changes a few seconds after they stop.
  useEffect(() => {
    if (!auth || !pulled.current) return;
    const h = setTimeout(() => account.push(auth.token, snapRef.current).then(() => setSyncMsg('Synced just now.')).catch(onAuthError), 4000);
    return () => clearTimeout(h);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, auth]);
  const syncNow = () => account.push(auth.token, snapRef.current).then(() => setSyncMsg('Synced just now.')).catch(onAuthError);
  const loadCloud = () => account.pull(auth.token).then((r) => { if (r.state) applyRemote(r.state); else setSyncMsg('Nothing in the cloud yet.'); }).catch(onAuthError);

  // ---- Mood log: one small record per day (average score + how often each mood) ----
  const moodLogged = useRef(false);
  useEffect(() => {
    if (!moodLogged.current) { moodLogged.current = true; return; } // skip the initial default
    const d = dayKey(new Date());
    setMoodstats((old) => {
      const cur = old[d] || { sum: 0, n: 0, moods: {} };
      const next = { ...old, [d]: { sum: cur.sum + score, n: cur.n + 1, moods: { ...cur.moods, [mood]: (cur.moods[mood] || 0) + 1 } } };
      const keys = Object.keys(next).sort();
      return keys.length > 30 ? Object.fromEntries(keys.slice(-30).map((k) => [k, next[k]])) : next;
    });
  }, [score, mood, setMoodstats]);

  // ---- Reminders fire while the tab is open ----
  useEffect(() => {
    const t = setInterval(() => {
      const due = dueReminders(remindersRef.current);
      if (!due.length) return;
      setReminders((old) => old.filter((r) => !due.some((d) => d.id === r.id)));
      due.forEach((r) => {
        toast('⏰ Reminder', r.text, '', 12000);
        pushAvatarRef.current({ text: reminderFire(r, { name: latest.current.settings.name, lang: latest.current.lang }), mood: 'Excited', action: 'greet', delta: 1 });
      });
    }, 15_000);
    return () => clearInterval(t);
  // Stable timer on purpose: a timer without deps would restart on every render and never fire.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const remindersRef = useRef(reminders);
  useEffect(() => { remindersRef.current = reminders; }, [reminders]);

  // ---- Good-morning style greeting, once per day ----
  useEffect(() => {
    const today = new Date().toDateString();
    let seen = '';
    try { seen = localStorage.getItem('mba.greeted') || ''; } catch { /* ignore */ }
    if (seen === today) return undefined;
    const h = setTimeout(() => {
      try { localStorage.setItem('mba.greeted', today); } catch { /* ignore */ }
      pushAvatarRef.current({ text: greetingFor(new Date().getHours(), { name: settings.name, lang, streak: statsRef.current.streak }), mood: 'Happy', action: 'greet', delta: 2 });
    }, 2500);
    return () => clearTimeout(h);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const statsRef = useRef(stats);
  useEffect(() => { statsRef.current = stats; }, [stats]);

  const resetAll = () => {
    if (!window.confirm('Reset chat, memory and settings on this device?')) return;
    setSettings(DEFAULTS); setMessages(WELCOME); setMemory([]); setEvents([]); setReminders([]); setMoodstats({}); setSummary({ text: '', lastId: '' }); setStats(EMPTY_STATS); setXp(0); setMood('Happy'); setScore(98);
    setSheet(null);
  };

  const readAll = () => setNotifs((n) => n.map((x) => ({ ...x, read: true })));

  const gridClass = ['grid', view === '3D Avatar' && 'focus-avatar', chatUi.max && 'chat-max', chatUi.closed && 'chat-closed']
    .filter(Boolean).join(' ');

  return (
    <I18nContext.Provider value={i18n}>
    <div className="app">
      <Room filter={ROOMS.find((r) => r.id === settings.room)?.filter || ''} src={roomUrl} />
      <Sidebar
        active={sheet || view}
        onNavigate={navigate}
        open={menuOpen}
        name={settings.name}
        level={level}
        xpPct={xp % 100}
      />
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}

      <main className="main">
        <TopBar
          onMenu={() => setMenuOpen(true)}
          onPremium={() => toast('Premium is coming soon', 'No plans are available yet.')}
          notifications={notifs}
          onReadAll={readAll}
        />

        <div className={gridClass}>
          <section className="col-left">
            <MoodCard mood={mood} score={score} />
            <QuickActions onAction={quick} />
          </section>

          <section className="stage">
            <Hearts />
            {action && <Burst key={action.id} />}
            <Avatar3D
              mood={mood}
              facePose={facePose}
              speaking={speech.speaking}
              mouthRef={speech.mouthRef}
              action={action}
              quality={settings.quality}
              hairColor={settings.hair}
              outfitColor={settings.outfit}
              modelEntries={modelEntries}
              onModelLoad={(kind, info) => { setModelInfo({ kind, clips: info?.clips || [], error: '' }); toast('Custom avatar loaded', `Format: ${kind.toUpperCase()}${info?.clips?.length ? ` · ${info.clips.length} animations` : ''}`); }}
              onModelError={(error) => { setModelInfo({ kind: null, error }); toast('Model problem', error, 'warn', 8000); }}
            />

            <div className={`cam-pop ${cameraOpen ? 'open' : ''}`}>
              <button className="cam-close" onClick={() => setCameraOpen(false)} aria-label="Hide camera panel"><X size={18} /></button>
              <CameraPanel
                onFacePose={setFacePose}
                onCameraChange={setCameraOn}
                emotionAware={settings.emotionAware}
                onToggleEmotion={(v) => { viewerRef.current = ''; setSettings((s) => ({ ...s, emotionAware: v })); }}
                onEmotion={onViewerEmotion}
              />
            </div>

            <Dock
              cameraOn={cameraOn}
              cameraOpen={cameraOpen}
              onCamera={() => setCameraOpen((v) => !v)}
              listening={speech.listening}
              onMic={onMic}
              live={live}
              onLive={toggleLive}
              voiceOn={settings.voiceReplies}
              onVoice={toggleVoice}
              onGift={sendGift}
            />
          </section>

          <section className="col-right">
            {!chatUi.closed && (
              <ChatPanel messages={messages} typing={typing} mood={mood} onSend={send} ui={chatUi} setUi={setChatUi} />
            )}
            <Reactions mood={mood} onPick={pickMood} onMore={() => setSheet('Emotions')} />
          </section>
        </div>
      </main>

      <div className="signature" aria-hidden="true"><i /> <b>My Baby AI</b> ♡ <i /> <em>Always with you… ♡</em></div>
      <Toasts toasts={toasts} onClose={closeToast} />

      {sheet && (
        <Sheet title={i18n.t(SHEET_TITLES[sheet])} onClose={() => setSheet(null)}>
          {sheet === 'Customization' && (
            <CustomizeSheet
              settings={settings}
              setSettings={setSettings}
              modelInfo={modelInfo}
              level={level}
              hasRoom={Boolean(roomUrl)}
              onPickRoom={pickRoom}
              onRemoveRoom={removeRoom}
              hasSaved={Boolean(modelEntries)}
              onPickModel={pickModel}
              onRemoveModel={removeModel}
            />
          )}
          {sheet === 'Settings' && <SettingsSheet settings={settings} setSettings={setSettings} onReset={resetAll} voices={speech.voices} ttsOn={ttsOn} onTestVoice={() => speech.speak(lang === 'ar' ? 'أهلاً يا حبيبي، ده صوتي الجديد. عاجبك؟' : 'Hi my love, this is my voice. Do you like it?')} />}
          {sheet === 'Memory' && (
            <MemorySheet
              memory={memory}
              summary={summary.text}
              events={events}
              reminders={reminders}
              onDropReminder={(id) => setReminders((o) => o.filter((x) => x.id !== id))}
              onDropEvent={(id) => setEvents((o) => o.filter((x) => x.id !== id))}
              stats={stats}
              level={level}
              onClearSummary={() => setSummary({ text: '', lastId: summary.lastId })}
              onForget={(key) => setMemory((m) => m.filter((x) => x.key !== key))}
              onClear={() => setMemory([])}
            />
          )}
          {sheet === 'Emotions' && <EmotionsSheet moodstats={moodstats} mood={mood} onPick={(n) => { pickMood(n); setSheet(null); }} />}
          {sheet === 'Account' && <AccountSheet accountsOn={accountsOn} auth={auth} message={syncMsg} onAuth={doAuth} onSignOut={signOut} onSyncNow={syncNow} onLoadCloud={loadCloud} />}
          {sheet === 'Games' && <GamesSheet lang={lang} onFinish={gameDone} />}
          {sheet === 'About' && <AboutSheet aiOn={aiOn} />}
        </Sheet>
      )}
    </div>
    </I18nContext.Provider>
  );
}
