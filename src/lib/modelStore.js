// Remembers the character the user picked, inside this browser only (IndexedDB).
// Every call fails soft: private windows or blocked storage just mean "not remembered".
const DB = 'mba-model';
const STORE = 'kv';
const KEY = 'companion';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveModel(entries) {
  try { await run('readwrite', (s) => s.put(entries, KEY)); return true; } catch { return false; }
}
export async function loadSavedModel() {
  try { return (await run('readonly', (s) => s.get(KEY))) || null; } catch { return null; }
}
export async function clearSavedModel() {
  try { await run('readwrite', (s) => s.delete(KEY)); } catch { /* ignore */ }
}

export async function filesToEntries(fileList) {
  return Promise.all([...fileList].map(async (f) => ({ name: f.name, data: await f.arrayBuffer() })));
}

// Your own room background image (kept in this browser only).
export async function saveRoom(file) {
  try { await run('readwrite', (s) => s.put(file, 'room')); return true; } catch { return false; }
}
export async function loadRoom() {
  try { return (await run('readonly', (s) => s.get('room'))) || null; } catch { return null; }
}
export async function clearRoom() {
  try { await run('readwrite', (s) => s.delete('room')); } catch { /* ignore */ }
}
