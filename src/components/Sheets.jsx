import { useState } from 'react';
import { useT } from '../lib/i18n.js';
import FaceIcon from './FaceIcon.jsx';
import { MODEL_ACCEPT } from '../lib/modelLoader.js';
import { MOODS } from '../lib/brain.js';
import { OUTFITS, ROOMS, ACHIEVEMENTS } from '../lib/progress.js';

export const HAIR_COLORS = ['#17101f', '#4a2a1a', '#7a3b2e', '#c9a063', '#7a2bd6', '#d63a9a'];
export const OUTFIT_COLORS = ['#1c1426', '#3a1d6e', '#6a2bd6', '#c02a8c', '#1f6b8a', '#2c2c34'];

function Swatches({ colors, value, onPick, label }) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          className={value === c ? 'on' : ''}
          style={{ background: c }}
          onClick={() => onPick(c)}
        />
      ))}
    </div>
  );
}

const KIND_NOTE = {
  vrm: 'VRM: full support — facial expressions, blinking, lip movement, head follow and arm gestures.',
  glb: 'GLB: animations, head follow and facial morph targets are used if the model has them.',
  fbx: 'FBX: animations and head follow are used if the model has them.',
  obj: 'OBJ: a static mesh (no skeleton), so she sways, bounces and turns as one piece.',
};

export function CustomizeSheet({ settings, setSettings, modelInfo, level = 1, hasRoom = false, onPickRoom, onRemoveRoom, hasSaved, onPickModel, onRemoveModel }) {
  const t = useT();
  return (
    <>
      <h4>{t('My character model')}</h4>
      <label className="file-btn">
        {t('Choose model file(s)')}
        <input
          type="file"
          multiple
          accept={MODEL_ACCEPT}
          onChange={(e) => { onPickModel(e.target.files); e.target.value = ''; }}
        />
      </label>
      {hasSaved && <button className="link-btn" onClick={onRemoveModel}>{t('Remove my model')}</button>}
      <p className="hint">
        Accepts .vrm, .glb, .gltf, .fbx or .obj. For OBJ also select its .mtl and texture images at the same time.
        The file stays on this device (saved in your browser) and is never uploaded.
      </p>
      {modelInfo.kind && <p className="status ok">Loaded ✓ {KIND_NOTE[modelInfo.kind]}</p>}
      {modelInfo.clips?.length > 0 && <p className="hint">Animations ({modelInfo.clips.length}): {modelInfo.clips.join(', ')}</p>}
      {modelInfo.error && <p className="status bad">Couldn't load it: {modelInfo.error}</p>}

      <h4>{t('Hair color')}</h4>
      <Swatches label="Hair color" colors={HAIR_COLORS} value={settings.hair} onPick={(hair) => setSettings((s) => ({ ...s, hair }))} />
      <h4>{t('Room')}</h4>
      <div className="outfits">
        {ROOMS.map((r) => {
          const locked = level < r.level;
          return (
            <button key={r.id} disabled={locked} className={settings.room === r.id ? 'on' : ''} onClick={() => setSettings((st) => ({ ...st, room: r.id }))}>
              <i style={{ background: 'linear-gradient(135deg,#5a1fc9,#12062a)', filter: r.filter }} />
              <span>{r.name}</span>
              <small>{locked ? `🔒 Level ${r.level}` : 'Unlocked'}</small>
            </button>
          );
        })}
      </div>
      <label className="file-btn">
        {t('Use my own room image')}
        <input type="file" accept="image/*" onChange={(e) => { onPickRoom(e.target.files); e.target.value = ''; }} />
      </label>
      {hasRoom && <button className="link-btn" onClick={onRemoveRoom}>{t('Remove my room image')}</button>}
      <h4>{t('Outfits')}</h4>
      <div className="outfits">
        {OUTFITS.map((o) => {
          const locked = level < o.level;
          return (
            <button
              key={o.id}
              disabled={locked}
              className={settings.outfit === o.color ? 'on' : ''}
              onClick={() => setSettings((st) => ({ ...st, outfit: o.color }))}
              aria-label={locked ? `${o.name}, unlocks at level ${o.level}` : o.name}
            >
              <i style={{ background: o.color }} />
              <span>{o.name}</span>
              <small>{locked ? `🔒 Level ${o.level}` : 'Unlocked'}</small>
            </button>
          );
        })}
      </div>
      <h4>{t('Outfit color')}</h4>
      <Swatches label="Outfit color" colors={OUTFIT_COLORS} value={settings.outfit} onPick={(outfit) => setSettings((s) => ({ ...s, outfit }))} />
      <p className="hint">Hair and outfit colours apply to the built-in character only.</p>
    </>
  );
}

export function SettingsSheet({ settings, setSettings, onReset, voices = [], ttsOn = false, onTestVoice }) {
  const t = useT();
  const best = (voices || []).filter((v) => /natural|neural|premium|enhanced|google/i.test(v.name)).length;
  return (
    <>
      <label className="field">
        <span>{t('Your name')}</span>
        <input value={settings.name} maxLength={24} onChange={(e) => setSettings((s) => ({ ...s, name: e.target.value }))} />
      </label>
      <label className="field">
        <span>{t('Language (voice input and button replies)')}</span>
        <select value={settings.lang} onChange={(e) => setSettings((s) => ({ ...s, lang: e.target.value }))}>
          <option value="en-US">English</option>
          <option value="ar-EG">العربية (مصر)</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={settings.voiceReplies} onChange={(e) => setSettings((s) => ({ ...s, voiceReplies: e.target.checked }))} />
        <span>{t('Speak her replies out loud')}</span>
      </label>
      <label className="field">
        <span>Theme</span>
        <select value={settings.theme} onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value }))}>
          <option value="neon">Neon (original design)</option>
          <option value="glass">Glass Prime (frosted)</option>
        </select>
      </label>
      <h4>{t('Her personality')}</h4>
      <label className="field">
        <span>{t('Her name')}</span>
        <input value={settings.herName} maxLength={20} placeholder="My Baby AI" onChange={(e) => setSettings((s) => ({ ...s, herName: e.target.value }))} />
      </label>
      <label className="field">
        <span>{t('Style')}</span>
        <select value={settings.herStyle} onChange={(e) => setSettings((s) => ({ ...s, herStyle: e.target.value }))}>
          <option value="caring">Caring</option>
          <option value="playful">Playful</option>
          <option value="calm">Calm</option>
          <option value="shy">Shy</option>
          <option value="bold">Bold &amp; witty</option>
        </select>
      </label>
      <label className="field">
        <span>{t('Anything else about how she should talk?')}</span>
        <input value={settings.herNote} maxLength={200} placeholder="e.g. call me habibi, keep replies short" onChange={(e) => setSettings((s) => ({ ...s, herNote: e.target.value }))} />
      </label>
      <h4>{t('Performance')}</h4>
      <label className="field">
        <span>{t('Graphics quality')}</span>
        <select value={settings.quality} onChange={(e) => setSettings((s) => ({ ...s, quality: e.target.value }))}>
          <option value="high">High (sharp, shadows)</option>
          <option value="low">Light (faster on phones and old laptops)</option>
        </select>
      </label>
      <h4>{t('Her voice')}</h4>
      {ttsOn && (
        <label className="check">
          <input type="checkbox" checked={settings.premiumVoice} onChange={(e) => setSettings((s) => ({ ...s, premiumVoice: e.target.checked }))} />
          <span>Studio-quality voice (ElevenLabs, via your server)</span>
        </label>
      )}
      <label className="field">
        <span>{t('Voice')}</span>
        <select value={settings.voiceName} onChange={(e) => setSettings((s) => ({ ...s, voiceName: e.target.value }))}>
          <option value="">Automatic (best available)</option>
          {voices.map((v) => <option key={v.name + v.lang} value={v.name}>{v.name} · {v.lang}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{t('Speed')} {settings.voiceRate.toFixed(2)}</span>
        <input type="range" min="0.7" max="1.3" step="0.05" value={settings.voiceRate} onChange={(e) => setSettings((s) => ({ ...s, voiceRate: Number(e.target.value) }))} />
      </label>
      <label className="field">
        <span>{t('Pitch')} {settings.voicePitch.toFixed(2)}</span>
        <input type="range" min="0.8" max="1.4" step="0.05" value={settings.voicePitch} onChange={(e) => setSettings((s) => ({ ...s, voicePitch: Number(e.target.value) }))} />
      </label>
      <button className="file-btn" onClick={onTestVoice}>{t('▶ Test her voice')}</button>
      <p className="hint">
        {voices.length === 0 ? 'No voices found in this browser.' : best ? 'Natural-sounding voices found — Automatic picks the best one.' : 'Only basic voices found. For a much more human voice, open the app in Microsoft Edge (free “Natural” voices, including Egyptian Arabic) or install better voices in your system settings.'}
      </p>
      <p className="hint">Typed messages are answered in the language you write in.</p>
      <button className="danger" onClick={onReset}>{t('Reset chat, memory and settings')}</button>
    </>
  );
}

export function MemorySheet({ memory, summary, events = [], onDropEvent, reminders = [], onDropReminder, stats, level, onForget, onClear, onClearSummary }) {
  const t = useT();
  const done = new Set(stats.done);
  return (
    <>
      <div className="streak">
        <b>🔥 {stats.streak}</b><span>day streak</span>
        <b>🏆 {stats.best}</b><span>best</span>
        <b>💬 {stats.sent}</b><span>messages</span>
      </div>
      <h4>{t('Achievements')} ({done.size}/{ACHIEVEMENTS.length})</h4>
      <ul className="ach">
        {ACHIEVEMENTS.map((a) => (
          <li key={a.id} className={done.has(a.id) ? 'on' : ''}>
            <span>{done.has(a.id) ? a.icon : '🔒'}</span>
            <div><b>{a.title}</b><small>{a.desc}</small></div>
          </li>
        ))}
      </ul>
      <h4>{t('What she remembers')}</h4>
      {!memory.length && <p className="hint">She hasn't learned any facts yet. Try telling her “my name is …” or “I like …”.</p>}
      {memory.length > 0 && (
        <>
          <ul className="memory">
            {memory.map((m) => (
              <li key={m.key}><span>💜 {m.text}</span><button onClick={() => onForget(m.key)} aria-label={`Forget: ${m.text}`}>Forget</button></li>
            ))}
          </ul>
          <button className="danger" onClick={onClear}>{t('Forget all facts')}</button>
        </>
      )}
      {reminders.length > 0 && (
        <>
          <h4>⏰ Reminders</h4>
          <ul className="memory">
            {reminders.map((r) => (
              <li key={r.id}><span>{new Date(r.at).toLocaleString([], { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })} — {r.text}</span><button onClick={() => onDropReminder(r.id)}>Remove</button></li>
            ))}
          </ul>
        </>
      )}
      {events.length > 0 && (
        <>
          <h4>{t('Things coming up')}</h4>
          <ul className="memory">
            {events.map((e) => (
              <li key={e.id}><span>📅 {e.due} — {e.text}</span><button onClick={() => onDropEvent(e.id)} aria-label={`Remove: ${e.text}`}>Remove</button></li>
            ))}
          </ul>
        </>
      )}
      <h4>{t('Our story so far')}</h4>
      {summary
        ? (<><p className="summary">{summary}</p><button className="link-btn" onClick={onClearSummary}>{t('Forget the story')}</button></>)
        : <p className="hint">Once you have chatted for a while, Claude writes a short summary of your older conversations here so she keeps remembering them. (Needs the Claude server.)</p>}
      <p className="hint">Everything is stored only in this browser. Level {level}.</p>
    </>
  );
}

export function AccountSheet({ accountsOn = true, auth, message, onAuth, onSignOut, onSyncNow, onLoadCloud }) {
  const t = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (!accountsOn) {
    return <p className="hint">Accounts and cloud sync need a server with a writable disk (for example your own computer, a VPS or Docker). They are switched off on serverless hosts such as Vercel, where your data stays in this browser.</p>;
  }
  if (auth) {
    return (
      <>
        <p>Signed in as <b>{auth.email}</b></p>
        <p className="hint">Your chat, memory, progress and settings are backed up to this app's own server and follow you to other devices. Your 3D model file stays on this device.</p>
        <div className="row-btns">
          <button className="file-btn" onClick={onSyncNow}>{t('Sync now')}</button>
          <button className="file-btn" onClick={onLoadCloud}>{t('Load from cloud')}</button>
        </div>
        {message && <p className="status ok">{message}</p>}
        <button className="danger" onClick={onSignOut}>{t('Sign out')}</button>
      </>
    );
  }
  return (
    <>
      <p className="hint">Optional. Create an account to keep your relationship safe if you clear your browser or switch devices. Needs the app's server (npm run server).</p>
      <label className="field"><span>{t('Email')}</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field"><span>{t('Password (8+ characters)')}</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <div className="row-btns">
        <button className="file-btn" onClick={() => onAuth('login', email, password)}>{t('Sign in')}</button>
        <button className="file-btn" onClick={() => onAuth('register', email, password)}>{t('Create account')}</button>
      </div>
      {message && <p className="status">{message}</p>}
      <p className="hint">Use HTTPS if you deploy this publicly. Passwords are hashed on the server (scrypt) and never stored in plain text.</p>
    </>
  );
}

export function weekOf(moodstats, now = new Date()) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const r = moodstats[k];
    out.push({ key: k, label: d.toLocaleDateString([], { weekday: 'short' }), avg: r ? Math.round(r.sum / r.n) : null, moods: r?.moods || {} });
  }
  return out;
}

function MoodChart({ moodstats }) {
  const t = useT();
  const week = weekOf(moodstats || {});
  const totals = {};
  week.forEach((d) => Object.entries(d.moods).forEach(([m, n]) => { totals[m] = (totals[m] || 0) + n; }));
  const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  return (
    <section className="moodchart">
      <h4>{t('Her mood this week')}</h4>
      <div className="bars" role="img" aria-label="Average mood score for each of the last 7 days">
        {week.map((d) => (
          <div key={d.key} className="bar">
            <span className="val">{d.avg ?? ''}</span>
            <i style={{ height: `${d.avg ?? 0}%` }} className={d.avg == null ? 'empty' : ''} />
            <small>{d.label}</small>
          </div>
        ))}
      </div>
      <p className="hint">{top ? `${t('Most common')}: ${t(top[0])}` : t('Chat with her to start the chart.')}</p>
    </section>
  );
}

export function EmotionsSheet({ mood, onPick, moodstats }) {
  const t = useT();
  return (
    <>
    <MoodChart moodstats={moodstats} />
    <div className="emo-grid">
      {MOODS.map((m) => (
        <button key={m.name} className={mood === m.name ? 'active' : ''} onClick={() => onPick(m.name)}>
          <FaceIcon mood={m.name} size={84} />
          <b>{m.name}</b>
          <small>{m.tag}</small>
        </button>
      ))}
    </div>
    </>
  );
}

export function AboutSheet({ aiOn }) {
  return (
    <>
      <p><b>My Baby AI</b> v3.0.0 — a virtual 3D companion.</p>
      <p className="hint">
        {aiOn
          ? 'Brain: Claude (via your local server). Your messages are sent to Anthropic to generate replies.'
          : 'Brain: built-in phrase engine (limited topics, English and Arabic). Start the server with an Anthropic API key to chat with Claude.'}
      </p>
      <p className="hint">
        The camera only starts with your permission, runs locally in the browser, and is never uploaded or saved.
        Voice input uses your browser's speech service. Chat and memory are stored only on this device.
      </p>
    </>
  );
}
