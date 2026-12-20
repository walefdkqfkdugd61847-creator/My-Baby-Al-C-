// Picks the most human-sounding voice the browser offers and prepares text for speaking.
// Best free option: Microsoft Edge ("Natural"/"Online" neural voices, incl. Arabic) or Chrome with Google voices.

const FEMALE_HINT = /(female|aria|jenny|ava|emma|michelle|sonia|libby|zira|samantha|zoe|karen|moira|serena|allison|salma|hoda|laila|zariyah|fatima|maged_no|google uk english female)/i;
const MALE_HINT = /(male|guy|davis|tony|ryan|mark|david|daniel|alex|fred|shakir|naayf|hamed|bassel|maged|ahmed)/i;

export const langOf = (text) => (/[\u0600-\u06FF]/.test(text) ? 'ar' : 'en');

export function scoreVoice(v, lang) {
  const vl = (v.lang || '').toLowerCase().replace('_', '-');
  if (!vl.startsWith(lang)) return -1;
  let s = 0;
  const n = v.name || '';
  if (/natural|neural/i.test(n)) s += 100;          // Edge neural voices: closest to a real person
  if (/online/i.test(n)) s += 40;
  if (/premium|enhanced/i.test(n)) s += 60;          // macOS / iOS high-quality voices
  if (/google/i.test(n)) s += 35;
  if (!v.localService) s += 10;
  if (FEMALE_HINT.test(n) && !MALE_HINT.test(n)) s += 30;
  if (lang === 'ar' && /eg/.test(vl)) s += 15;       // Egyptian Arabic when available
  if (lang === 'en' && /en-us/.test(vl)) s += 5;
  if (/espeak|compact/i.test(n)) s -= 50;
  return s;
}

export function pickVoice(voices, lang, preferredName) {
  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName && (v.lang || '').toLowerCase().startsWith(lang));
    if (exact) return exact;
  }
  let best = null, bestScore = -1;
  for (const v of voices) {
    const s = scoreVoice(v, lang);
    if (s > bestScore) { best = v; bestScore = s; }
  }
  return best;
}

// Remove what a person would never read aloud: emoji, *actions*, markdown, links.
export function cleanForSpeech(text) {
  return text
    .replace(/\*[^*\n]{1,80}\*/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f_`#>~]/gu, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Short chunks give natural pauses and avoid Chrome cutting long utterances after ~15 s.
export function chunkSentences(text, max = 160) {
  const parts = text.match(/[^.!?؟۔…\n]+[.!?؟۔…]*/g) || [text];
  const out = [];
  for (const p of parts.map((x) => x.trim()).filter(Boolean)) {
    if (p.length <= max) { out.push(p); continue; }
    let cur = '';
    for (const w of p.split(/(?<=[,،;:])\s+/)) {
      if ((cur + ' ' + w).length > max && cur) { out.push(cur.trim()); cur = w; } else cur += ' ' + w;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}
