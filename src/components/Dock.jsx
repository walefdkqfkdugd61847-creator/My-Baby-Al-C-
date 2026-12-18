import { Camera, Mic, Volume2, VolumeX, Gift } from 'lucide-react';

function Wave({ active }) {
  return (
    <div className={`wave ${active ? 'active' : ''}`} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}
    </div>
  );
}

export default function Dock({ cameraOn, cameraOpen, onCamera, listening, onMic, voiceOn, onVoice, onGift }) {
  return (
    <div className="dock">
      <button className={`dock-btn ${cameraOpen ? 'on' : ''}`} onClick={onCamera} aria-pressed={cameraOpen}>
        <Camera size={32} />
        {cameraOn && <b className="live-dot" title="Camera is on" />}
        <span>Camera</span>
      </button>
      <Wave active={listening} />
      <div className="mic-wrap">
        <button className={`mic ${listening ? 'live' : ''}`} onClick={onMic} aria-pressed={listening} aria-label="Talk to her">
          <Mic size={46} strokeWidth={1.8} />
        </button>
        <span>{listening ? 'Listening…' : 'Talk to Her'}</span>
      </div>
      <Wave active={listening} />
      <button className={`dock-btn ${voiceOn ? 'on' : ''}`} onClick={onVoice} aria-pressed={voiceOn}>
        {voiceOn ? <Volume2 size={32} /> : <VolumeX size={32} />}
        <span>Voice {voiceOn ? 'ON' : 'OFF'}</span>
      </button>
      <button className="dock-btn" onClick={onGift}>
        <Gift size={32} color="#ff6be0" />
        <span>Gift</span>
      </button>
    </div>
  );
}
