// Talks to the local backend (server/index.js). The API key never reaches the browser.
// Every function fails soft: callers fall back to the local phrase engine.

export async function checkServer() {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(2500) });
    return r.ok ? await r.json() : {};
  } catch {
    return {};
  }
}

export async function checkAI() {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return false;
    const j = await r.json();
    return Boolean(j.ai);
  } catch {
    return false;
  }
}

export async function askAI({ messages, name, memory, summary, event, viewer, events, persona }) {
  const r = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, name, memory, summary, event, viewer, events, persona }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || `AI request failed (${r.status})`);
  }
  const j = await r.json();
  return { text: j.text, mood: j.mood, action: j.action, delta: j.mood ? 3 : 1 };
}

export async function summarizeAI({ messages, summary }) {
  const r = await fetch('/api/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, summary }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error(`summary failed (${r.status})`);
  return (await r.json()).summary;
}
