// Optional account + cloud sync against this app's own server (no third party).
const KEY = 'mba.auth';
export const SYNC_KEYS = ['settings', 'messages', 'memory', 'xp', 'summary', 'stats', 'events', 'reminders', 'moodstats'];

export function getAuth() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
}
export function setAuth(a) {
  try { if (a) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); } catch { /* private mode */ }
}

async function call(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Request failed (${r.status})`), { status: r.status });
  return j;
}

export const register = (email, password) => call('/api/auth/register', { method: 'POST', body: { email, password } });
export const login = (email, password) => call('/api/auth/login', { method: 'POST', body: { email, password } });
export const pull = (token) => call('/api/sync', { token });
export const push = (token, state) => call('/api/sync', { method: 'PUT', token, body: { state } });

// A fresh install has nothing worth keeping, so the cloud copy can safely replace it.
export function isFresh(local) {
  return (local.xp || 0) === 0 && (local.messages || []).length <= 1;
}
