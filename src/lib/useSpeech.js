import { useCallback, useEffect, useRef, useState } from 'react';
import { pickVoice, cleanForSpeech, chunkSentences, langOf } from './voice.js';

// Browser voice: SpeechRecognition (mic -> text) and speechSynthesis (text -> voice).
// Both are optional browser features; `supported` tells the UI whether the mic works.
// Audio is handled by the browser's own speech services — this app stores nothing.
export function useSpeech({ lang = 'en-US', onResult, voiceName = '', rate = 1, pitch = 1.05, premium = false, onVoiceError }) {
  const recRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { onResultRef.current = onResult; }, [onResult]);

  const Ctor = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const supported = Boolean(Ctor);

  const stop = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
  }, []);

  const start = useCallback(() => {
    if (!Ctor || recRef.current) return;
    setError('');
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript;
      if (text) onResultRef.current?.(text);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError('Microphone permission was denied.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setError('Voice input failed: ' + e.error);
    };
    rec.onend = () => { recRef.current = null; setListening(false); };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
    }
  }, [Ctor, lang]);

  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, []);
  const voicesRef = useRef(voices);
  useEffect(() => { voicesRef.current = voices; }, [voices]);
  const opts = useRef({ voiceName, rate, pitch });
  useEffect(() => { opts.current = { voiceName, rate, pitch }; }, [voiceName, rate, pitch]);
  const queueId = useRef(0);

  // ---- Mouth level (0..1) for lip-sync: real audio loudness for the studio voice,
  // word-boundary pulses for browser voices, with a gentle fallback when a voice gives neither.
  const mouthRef = useRef(0);
  const pulseRef = useRef({ v: 0, last: 0 });
  const analyserRef = useRef(null);
  useEffect(() => {
    if (!speaking) { mouthRef.current = 0; return undefined; }
    let raf = 0;
    const buf = new Uint8Array(256);
    const loop = (now) => {
      const an = analyserRef.current;
      if (an) {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; }
        mouthRef.current = Math.min(1, Math.sqrt(sum / buf.length) * 5);
      } else {
        const p = pulseRef.current;
        p.v *= 0.88; // decay between words
        if (now - p.last > 450) mouthRef.current = 0.3 + Math.abs(Math.sin(now / 80)) * 0.4;
        else mouthRef.current = p.v;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [speaking]);

  const audioRef = useRef(null);
  const premiumRef = useRef(premium);
  const onVoiceErrorRef = useRef(onVoiceError);
  useEffect(() => { onVoiceErrorRef.current = onVoiceError; }, [onVoiceError]);
  useEffect(() => { premiumRef.current = premium; }, [premium]);

  // Optional studio-quality voice from the server (ElevenLabs). Falls back to the browser voice on any error.
  const speakPremium = useCallback(async (clean, id, fallback) => {
    try {
      const r = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
        signal: AbortSignal.timeout(22000),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || 'Voice service error ' + r.status);
      }
      const url = URL.createObjectURL(await r.blob());
      if (queueId.current !== id) { URL.revokeObjectURL(url); return; }
      const a = new Audio(url);
      audioRef.current = a;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        const src = ctx.createMediaElementSource(a);
        const an = ctx.createAnalyser();
        an.fftSize = 256;
        src.connect(an); an.connect(ctx.destination);
        analyserRef.current = an;
        a.addEventListener('ended', () => { analyserRef.current = null; ctx.close().catch(() => {}); });
      } catch { analyserRef.current = null; }
      a.onplay = () => setSpeaking(true);
      const done = () => { URL.revokeObjectURL(url); if (queueId.current === id) setSpeaking(false); };
      a.onended = done; a.onerror = done;
      await a.play();
    } catch (e) {
      // Tell the user why (once), then speak with the browser voice so she is never silent.
      onVoiceErrorRef.current?.(e?.name === 'NotAllowedError' ? 'The browser blocked audio playback. Tap anywhere on the page and try again.' : e?.message || 'Studio voice failed.');
      if (queueId.current === id) fallback();
    }
  }, []);

  const speak = useCallback((text) => {
    if (typeof window === 'undefined') return;
    const clean = cleanForSpeech(text);
    if (!clean) return;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (premiumRef.current) {
      const id = ++queueId.current;
      window.speechSynthesis?.cancel();
      speakPremium(clean, id, () => speakBrowser(clean));
      return;
    }
    speakBrowser(clean);
  }, [speakPremium]); // eslint-disable-line react-hooks/exhaustive-deps

  function speakBrowser(clean) {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const id = ++queueId.current;
    const l = langOf(clean);
    const voice = pickVoice(voicesRef.current, l, opts.current.voiceName);
    const chunks = chunkSentences(clean);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = l === 'ar' ? 'ar-EG' : 'en-US';
      // Tiny variation per sentence keeps it from sounding like a metronome.
      u.rate = Math.min(1.4, Math.max(0.6, opts.current.rate * (1 + (i % 2 ? 0.02 : -0.02))));
      u.pitch = Math.min(1.6, Math.max(0.6, opts.current.pitch + (chunk.endsWith('?') ? 0.08 : 0)));
      if (i === 0) u.onstart = () => setSpeaking(true);
      const last = i === chunks.length - 1;
      u.onend = () => { if (last && queueId.current === id) setSpeaking(false); };
      u.onboundary = (e) => { if (e.name === 'word' || e.name === undefined) pulseRef.current = { v: 0.6 + Math.random() * 0.4, last: performance.now() }; };
      u.onerror = () => { if (queueId.current === id) setSpeaking(false); };
      synth.speak(u);
    });
  }

  const cancelSpeak = useCallback(() => {
    queueId.current++;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    try { recRef.current?.abort(); } catch { /* ignore */ }
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }, []);

  return { supported, listening, speaking, mouthRef, error, voices, start, stop, speak, cancelSpeak };
}
