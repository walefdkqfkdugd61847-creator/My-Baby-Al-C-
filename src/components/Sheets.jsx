import FaceIcon from './FaceIcon.jsx';
import { MODEL_ACCEPT } from '../lib/modelLoader.js';
import { MOODS } from '../lib/brain.js';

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

export function CustomizeSheet({ settings, setSettings, modelInfo, hasSaved, onPickModel, onRemoveModel }) {
  return (
    <>
      <h4>My character model</h4>
      <label className="file-btn">
        Choose model file(s)
        <input
          type="file"
          multiple
          accept={MODEL_ACCEPT}
          onChange={(e) => { onPickModel(e.target.files); e.target.value = ''; }}
        />
      </label>
      {hasSaved && <button className="link-btn" onClick={onRemoveModel}>Remove my model</button>}
      <p className="hint">
        Accepts .vrm, .glb, .gltf, .fbx or .obj. For OBJ also select its .mtl and texture images at the same time.
        The file stays on this device (saved in your browser) and is never uploaded.
      </p>
      {modelInfo.kind && <p className="status ok">Loaded ✓ {KIND_NOTE[modelInfo.kind]}</p>}
      {modelInfo.clips?.length > 0 && <p className="hint">Animations ({modelInfo.clips.length}): {modelInfo.clips.join(', ')}</p>}
      {modelInfo.error && <p className="status bad">Couldn't load it: {modelInfo.error}</p>}

      <h4>Hair color</h4>
      <Swatches label="Hair color" colors={HAIR_COLORS} value={settings.hair} onPick={(hair) => setSettings((s) => ({ ...s, hair }))} />
      <h4>Outfit color</h4>
      <Swatches label="Outfit color" colors={OUTFIT_COLORS} value={settings.outfit} onPick={(outfit) => setSettings((s) => ({ ...s, outfit }))} />
      <p className="hint">Hair and outfit colours apply to the built-in character only.</p>
    </>
  );
}

export function SettingsSheet({ settings, setSettings, onReset }) {
  return (
    <>
      <label className="field">
        <span>Your name</span>
        <input value={settings.name} maxLength={24} onChange={(e) => setSettings((s) => ({ ...s, name: e.target.value }))} />
      </label>
      <label className="field">
        <span>Language (voice input and button replies)</span>
        <select value={settings.lang} onChange={(e) => setSettings((s) => ({ ...s, lang: e.target.value }))}>
          <option value="en-US">English</option>
          <option value="ar-EG">العربية (مصر)</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={settings.voiceReplies} onChange={(e) => setSettings((s) => ({ ...s, voiceReplies: e.target.checked }))} />
        <span>Speak her replies out loud</span>
      </label>
      <p className="hint">Typed messages are answered in the language you write in.</p>
      <button className="danger" onClick={onReset}>Reset chat, memory and settings</button>
    </>
  );
}

export function MemorySheet({ memory, onForget, onClear }) {
  if (!memory.length) {
    return <p className="hint">She hasn't learned anything yet. Try telling her “my name is …” or “I like …”.</p>;
  }
  return (
    <>
      <ul className="memory">
        {memory.map((m) => (
          <li key={m.key}><span>💜 {m.text}</span><button onClick={() => onForget(m.key)} aria-label={`Forget: ${m.text}`}>Forget</button></li>
        ))}
      </ul>
      <button className="danger" onClick={onClear}>Forget everything</button>
      <p className="hint">Memories are stored only in this browser.</p>
    </>
  );
}

export function EmotionsSheet({ mood, onPick }) {
  return (
    <div className="emo-grid">
      {MOODS.map((m) => (
        <button key={m.name} className={mood === m.name ? 'active' : ''} onClick={() => onPick(m.name)}>
          <FaceIcon mood={m.name} size={84} />
          <b>{m.name}</b>
          <small>{m.tag}</small>
        </button>
      ))}
    </div>
  );
}

export function AboutSheet({ aiOn }) {
  return (
    <>
      <p><b>My Baby AI</b> v0.7.0 — a virtual 3D companion.</p>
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
