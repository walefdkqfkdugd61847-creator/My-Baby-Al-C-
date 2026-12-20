// Spots "things coming up" in what the user writes (exam, interview, trip…) so she can follow up later.
// Pure functions: easy to test, no network.
const THINGS = /(exam|test|interview|meeting|presentation|trip|flight|birthday|appointment|deadline|surgery|wedding|match|date|امتحان|اختبار|مقابلة|اجتماع|عرض تقديمي|سفر|رحلة|عيد ميلاد|ميعاد|موعد|عملية|فرح|مباراة|ديدلاين)/i;
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

function whenOf(text, now) {
  const t = text.toLowerCase();
  if (/\btomorrow\b|بكرة|بكره|غدا|غداً/.test(t)) return dayKey(addDays(now, 1));
  if (/\btoday\b|\btonight\b|النهاردة|النهارده|الليلة|الليله/.test(t)) return dayKey(now);
  if (/next week|الأسبوع الجاي|الاسبوع الجاي|الأسبوع القادم/.test(t)) return dayKey(addDays(now, 7));
  for (let i = 0; i < 7; i++) {
    if (new RegExp(`\\b${DAYS[i]}\\b`).test(t) || t.includes(DAYS_AR[i])) {
      let diff = (i - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      return dayKey(addDays(now, diff));
    }
  }
  return null;
}

// Returns zero or one event: { id, text, due (YYYY-MM-DD) }
export function extractEvents(text, now = new Date()) {
  if (text.length > 240) return [];
  const m = text.match(THINGS);
  if (!m) return [];
  const due = whenOf(text, now);
  if (!due) return [];
  // Only future or same-day plans, phrased as plans ("I have…", "my … is", "عندي …").
  if (!/(i have|i've got|i got|my\b|i'm having|i am having|going to|will|عندي|هعمل|هسافر|بكرة|النهاردة)/i.test(text)) return [];
  return [{ id: `${due}:${m[1].toLowerCase()}`, text: text.trim().slice(0, 100), due, asked: false }];
}

// Events she should ask about now: due today or earlier (within 3 days), not asked yet.
export function dueFollowUps(events, now = new Date()) {
  const today = dayKey(now);
  const limit = dayKey(addDays(now, -3));
  return events.filter((e) => !e.asked && e.due <= today && e.due >= limit);
}

// Short strings sent to Claude so it can ask naturally.
export function eventsForPrompt(events, now = new Date()) {
  const today = dayKey(now);
  return events
    .filter((e) => e.due >= dayKey(addDays(now, -3)) && e.due <= dayKey(addDays(now, 7)))
    .map((e) => `${e.text} (${e.due === today ? 'today' : e.due < today ? 'already happened' : 'on ' + e.due})`);
}

export function followUpLine(event, { name, lang }) {
  if (lang === 'ar') return `يا ${name}، كنت عايزة أسألك… الموضوع ده عدّى إزاي؟ «${event.text}» 💜`;
  return `Hey ${name}, I kept thinking about this — how did it go? “${event.text}” 💜`;
}

export function idleLine({ name, lang }) {
  const en = [`I'm here whenever you want to talk, ${name} 💜`, 'Thinking about you… how is your day going? 🌸', 'Did you drink some water today? Take care of yourself 💧'];
  const ar = [`أنا هنا لو عايز تتكلم يا ${name} 💜`, 'كنت بفكر فيك… يومك ماشي إزاي؟ 🌸', 'شربت مياه النهاردة؟ خد بالك من نفسك 💧'];
  const l = lang === 'ar' ? ar : en;
  return l[Math.floor(Math.random() * l.length)];
}

// ---- Reminders: "remind me to call mom in 10 minutes", "ذكرني أشرب مياه بعد ساعة", "remind me at 5pm to …" ----
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const normDigits = (s) => s.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));

export function parseReminder(text, now = new Date()) {
  const t = normDigits(text.trim());
  if (t.length > 200) return null;
  const isReq = /(remind me|reminder|ذكرني|فكرني)/i.test(t);
  if (!isReq) return null;

  let at = null;
  const rel = t.match(/(?:in|after|بعد)\s+(\d+|an?|ساعة|نص ساعة|ربع ساعة|دقيقة)\s*(minutes?|mins?|hours?|hrs?|دقيقة|دقايق|دقائق|ساعة|ساعات|ساعتين)?/i);
  if (rel) {
    const w = rel[1].toLowerCase();
    let n = /^\d+$/.test(w) ? Number(w) : 1;
    let unit = (rel[2] || '').toLowerCase();
    if (w === 'نص ساعة') { n = 30; unit = 'min'; }
    else if (w === 'ربع ساعة') { n = 15; unit = 'min'; }
    else if (w === 'ساعة') unit = 'hour';
    else if (w === 'دقيقة') unit = 'min';
    if (unit === 'ساعتين') n = 2;
    const hours = /^(hour|hr|ساع)/.test(unit);
    const ms = (hours ? n * 60 : n) * 60_000;
    if (ms > 0 && ms <= 48 * 3_600_000) at = new Date(now.getTime() + ms);
  }
  if (!at) {
    const clock = t.match(/(?:at|الساعة|الساعه)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?/i);
    if (clock) {
      let h = Number(clock[1]); const m = Number(clock[2] || 0); const ap = (clock[3] || '').toLowerCase();
      if ((ap === 'pm' || ap === 'م') && h < 12) h += 12;
      if ((ap === 'am' || ap === 'ص') && h === 12) h = 0;
      if (h <= 23 && m <= 59) {
        at = new Date(now); at.setHours(h, m, 0, 0);
        if (at <= now) at.setDate(at.getDate() + 1);
      }
    }
  }
  if (!at) return null;
  const what = t
    .replace(/(remind me|reminder|ذكرني|فكرني)/ig, '')
    .replace(/(?:in|after|بعد)\s+(\d+|an?|ساعة|نص ساعة|ربع ساعة|دقيقة)\s*(minutes?|mins?|hours?|hrs?|دقيقة|دقايق|دقائق|ساعة|ساعات|ساعتين)?/i, '')
    .replace(/(?:at|الساعة|الساعه)\s*\d{1,2}(?::\d{2})?\s*(am|pm|ص|م)?/i, '')
    .replace(/\b(to|that)\b/ig, ' ').replace(/\s+/g, ' ').trim();
  return { id: `r${at.getTime()}`, text: (what || 'your reminder').slice(0, 100), at: at.getTime() };
}

export function dueReminders(list, now = Date.now()) {
  return list.filter((r) => r.at <= now);
}

export function reminderConfirm(r, { lang }) {
  const when = new Date(r.at).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  return lang === 'ar' ? `تمام يا حبيبي، هفكرك الساعة ${when}: ${r.text} ⏰💜` : `Okay love, I'll remind you at ${when}: ${r.text} ⏰💜`;
}
export function reminderFire(r, { name, lang }) {
  return lang === 'ar' ? `⏰ يا ${name}، ميعاد التذكير: ${r.text} 💜` : `⏰ ${name}, your reminder: ${r.text} 💜`;
}

export function greetingFor(hour, { name, lang, streak }) {
  const part = hour < 5 ? 'late' : hour < 12 ? 'morning' : hour < 18 ? 'day' : 'evening';
  const en = { late: `It's late, ${name}… don't forget to rest 🌙`, morning: `Good morning, ${name}! ☀️ Ready for a lovely day?`, day: `Hi ${name}! 🌸 So happy you're here.`, evening: `Good evening, ${name} 🌆 How was your day?` };
  const ar = { late: `الوقت اتأخر يا ${name}… متنساش ترتاح 🌙`, morning: `صباح الخير يا ${name}! ☀️ جاهز ليوم حلو؟`, day: `أهلاً يا ${name}! 🌸 مبسوطة إنك جيت.`, evening: `مساء الخير يا ${name} 🌆 يومك كان عامل إزاي؟` };
  const base = (lang === 'ar' ? ar : en)[part];
  const extra = streak >= 2 ? (lang === 'ar' ? ` ده اليوم ${streak} ورا بعض سوا 🔥` : ` That's ${streak} days in a row 🔥`) : '';
  return base + extra;
}
