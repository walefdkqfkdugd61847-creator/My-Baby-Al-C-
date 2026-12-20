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
import { CustomizeSheet, SettingsSheet, MemorySheet, EmotionsSheet, AboutSheet } from './components/Sheets.jsx';
import { usePersisted, uid, clamp } from './lib/store.js';
import { useSpeech } from './lib/useSpeech.js';
import { checkAI, askAI, summarizeAI } from './lib/ai.js';
import { ACHIEVEMENTS, EMPTY_STATS, tickStreak } from './lib/progress.js';
import { loadSavedModel, saveModel, clearSavedModel, filesToEntries } from './lib/modelStore.js';
import { MOOD_SCORE, GIFTS, reply, actionReply, reactionReply, giftReply, extractFacts, isArabic } from './lib/brain.js';
import { X } from 'lucide-react';

const DEFAULTS = { name: 'Mohamed', lang: 'en-US', voiceReplies: true, hair: '#17101f', outfit: '#1c1426', voiceName: '', voiceRate: 1, voicePitch: 1.05 };
const WELCOME = [{ id: 'welcome', from: 'avatar', text: 'Hi my love! 💗 How are you today? 😊' }];
const NOTIFS = [
  { id: 'n1', icon: '💜', title: 'Welcome back!', body: 'She missed you.', read: false },
  { id: 'n2', icon: '🔒', title: 'Camera stays private', body: 'It only starts when you press Camera, and never uploads.', read: false },
  { id: 'n3', icon: '💡', title: 'Try saying “my name is …”', body: 'She will remember it in Memory.', read: false },
];
const SHEETS = ['Emotions', 'Settings', 'Customization', 'Memory', 'About'];
const SHEET_TITLES = { Emotions: 'Her Emotions', Settings: 'Settings', Customization: 'Customization', Memory: 'Memory', About: 'About' };

export default function App() {
  const [stored, setSettings] = usePersisted('mba.settings', DEFAULTS);
  const settings = useMemo(() => ({ ...DEFAULTS, ...stored }), [stored]);
  const [messages, setMessages] = usePersisted('mba.messages', WELCOME);
  const [memory, setMemory] = usePersisted('mba.memory', []);
  const [xp, setXp] = usePersisted('mba.xp', 0);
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
  const [modelEntries, setModelEntries] = useState(null);
  const [modelInfo, setModelInfo] = useState({ kind: null, error: '' });
  const timers = useRef([]);
  const messagesRef = useRef(messages);
  const aiWarned = useRef(false);
  const summarizing = useRef(false);
  const summaryRef = useRef(summary);
  useEffect(() => { summaryRef.current = summary; }, [summary]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const lang = settings.lang.startsWith('ar') ? 'ar' : 'en';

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
    const name = facts.find((f) => f.key === 'name')?.value || settings.name;
    const local = () => reply(text, { name });
    if (!aiOn) { respondLater(local()); return; }

    setTyping(true);
    askAI({
      messages: [...messagesRef.current, { from: 'user', text }],
      name,
      memory: [...memory.map((m) => m.text), ...facts.map((f) => f.text)],
      summary: summary.text,
    })
      .then((r) => { setTyping(false); pushAvatar({ ...r, xp: 6 }); })
      .catch(() => {
        setTyping(false);
        pushAvatar(local());
        if (!aiWarned.current) {
          aiWarned.current = true;
          toast('AI is offline', 'Using the built-in phrases for now.', 'warn');
        }
      });
  }

  // Button taps: Claude writes a fresh line when it is connected; the phrase engine is the fallback.
  // The fallback's mood/gesture are kept so the buttons always do something visible.
  const react = (event, fallback) => {
    if (!aiOn) { respondLater(fallback); return; }
    setTyping(true);
    askAI({
      messages: messagesRef.current,
      name: settings.name,
      memory: memory.map((m) => m.text),
      summary: summary.text,
      event,
    })
      .then((r) => { setTyping(false); pushAvatar({ ...r, mood: r.mood || fallback.mood, action: r.action || fallback.action, xp: 6 }); })
      .catch(() => { setTyping(false); pushAvatar(fallback); });
  };
  const quick = (kind) => {
    if (kind === 'hug') setStats((s) => ({ ...s, hugs: s.hugs + 1 }));
    react(`the user pressed the ${kind} action button`, actionReply(kind, { name: settings.name, lang }));
  };
  const pickMood = (name) => react(`the user told her to feel ${name}`, reactionReply(name, { lang }));
  const sendGift = () => {
    const gift = GIFTS[Math.floor(Math.random() * GIFTS.length)];
    toast(`You sent ${gift.en} ${gift.emoji}`, 'She loved it!');
    setStats((s) => ({ ...s, gifts: s.gifts + 1 }));
    react(`the user sent her a gift: ${gift.en}`, giftReply(gift, { name: settings.name, lang }));
  };

  // ---- Voice ----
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
    checkAI().then((ok) => {
      if (!alive) return;
      setAiOn(ok);
      if (ok) toast('Claude is connected', 'She can now chat about anything ♡', '', 5000);
    });
    return () => { alive = false; };
  }, [toast]);

  useEffect(() => {
    if (speech.error) toast('Voice problem', speech.error, 'warn');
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

  const resetAll = () => {
    if (!window.confirm('Reset chat, memory and settings on this device?')) return;
    setSettings(DEFAULTS); setMessages(WELCOME); setMemory([]); setSummary({ text: '', lastId: '' }); setStats(EMPTY_STATS); setXp(0); setMood('Happy'); setScore(98);
    setSheet(null);
  };

  const readAll = () => setNotifs((n) => n.map((x) => ({ ...x, read: true })));

  const gridClass = ['grid', view === '3D Avatar' && 'focus-avatar', chatUi.max && 'chat-max', chatUi.closed && 'chat-closed']
    .filter(Boolean).join(' ');

  return (
    <div className="app">
      <Room />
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
              action={action}
              hairColor={settings.hair}
              outfitColor={settings.outfit}
              modelEntries={modelEntries}
              onModelLoad={(kind, info) => { setModelInfo({ kind, clips: info?.clips || [], error: '' }); toast('Custom avatar loaded', `Format: ${kind.toUpperCase()}${info?.clips?.length ? ` · ${info.clips.length} animations` : ''}`); }}
              onModelError={(error) => { setModelInfo({ kind: null, error }); toast('Model problem', error, 'warn', 8000); }}
            />

            <div className={`cam-pop ${cameraOpen ? 'open' : ''}`}>
              <button className="cam-close" onClick={() => setCameraOpen(false)} aria-label="Hide camera panel"><X size={18} /></button>
              <CameraPanel onFacePose={setFacePose} onCameraChange={setCameraOn} />
            </div>

            <Dock
              cameraOn={cameraOn}
              cameraOpen={cameraOpen}
              onCamera={() => setCameraOpen((v) => !v)}
              listening={speech.listening}
              onMic={onMic}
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

      <Toasts toasts={toasts} onClose={closeToast} />

      {sheet && (
        <Sheet title={SHEET_TITLES[sheet]} onClose={() => setSheet(null)}>
          {sheet === 'Customization' && (
            <CustomizeSheet
              settings={settings}
              setSettings={setSettings}
              modelInfo={modelInfo}
              level={level}
              hasSaved={Boolean(modelEntries)}
              onPickModel={pickModel}
              onRemoveModel={removeModel}
            />
          )}
          {sheet === 'Settings' && <SettingsSheet settings={settings} setSettings={setSettings} onReset={resetAll} voices={speech.voices} onTestVoice={() => speech.speak(lang === 'ar' ? 'أهلاً يا حبيبي، ده صوتي الجديد. عاجبك؟' : 'Hi my love, this is my voice. Do you like it?')} />}
          {sheet === 'Memory' && (
            <MemorySheet
              memory={memory}
              summary={summary.text}
              stats={stats}
              level={level}
              onClearSummary={() => setSummary({ text: '', lastId: summary.lastId })}
              onForget={(key) => setMemory((m) => m.filter((x) => x.key !== key))}
              onClear={() => setMemory([])}
            />
          )}
          {sheet === 'Emotions' && <EmotionsSheet mood={mood} onPick={(n) => { pickMood(n); setSheet(null); }} />}
          {sheet === 'About' && <AboutSheet aiOn={aiOn} />}
        </Sheet>
      )}
    </div>
  );
}
