import { useCallback, useEffect, useRef, useState } from 'react';

// Browser voice: SpeechRecognition (mic -> text) and speechSynthesis (text -> voice).
// Both are optional browser features; `supported` tells the UI whether the mic works.
// Audio is handled by the browser's own speech services — this app stores nothing.
export function useSpeech({ lang = 'en-US', onResult }) {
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

  const speak = useCallback((text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    // Strip emoji so the voice doesn't read them out.
    const clean = text.replace(/[\p{Extended_Pictographic}\u200d\ufe0f*~]/gu, '').trim();
    if (!clean) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = /[\u0600-\u06FF]/.test(clean) ? 'ar-SA' : 'en-US';
    u.pitch = 1.25;
    u.rate = 1;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, []);

  const cancelSpeak = useCallback(() => {
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    try { recRef.current?.abort(); } catch { /* ignore */ }
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }, []);

  return { supported, listening, speaking, error, start, stop, speak, cancelSpeak };
}
