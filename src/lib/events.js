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
