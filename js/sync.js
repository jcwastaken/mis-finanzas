// Sincronización teléfono ↔ computadora usando el mismo script de Google que lee las alertas de BAC.
// Cada dispositivo envía lo que cambió y recibe lo que cambiaron los demás. Gana el cambio más reciente.
import { data, setSetting, onChange, localChanges, applyRemote, replaceWithRemote } from './store.js';
import { bacConfigured } from './bac.js';
import { refresh } from './ui.js';

export const syncState = { running: false, error: null };
export const syncEnabled = () => bacConfigured() && data.settings.syncEnabled === true;

async function post(body) {
  let res;
  try {
    res = await fetch(data.settings.bacUrl, {
      method: 'POST',
      // text/plain evita la verificación previa (CORS) que Google no acepta.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ key: data.settings.bacKey, ...body }),
      redirect: 'follow',
    });
  } catch {
    throw new Error(navigator.onLine === false ? 'Sin conexión a internet' : 'Google no respondió');
  }
  let j;
  try { j = await res.json(); } catch { throw new Error('Respuesta inválida del script'); }
  if (!j.ok) throw new Error(j.error === 'clave' ? 'La clave no coincide' : (j.error || 'Error del script'));
  return j;
}

async function get(params) {
  const u = new URL(data.settings.bacUrl);
  u.searchParams.set('key', data.settings.bacKey);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  let res;
  try { res = await fetch(u.toString(), { cache: 'no-store' }); } catch { throw new Error('Google no respondió'); }
  const j = await res.json();
  if (!j.ok) throw new Error(j.error === 'clave' ? 'La clave no coincide' : (j.error || 'Error del script'));
  return j;
}

// Revisa que el script esté actualizado y cuántos datos tiene la nube.
export async function cloudInfo() {
  const j = await get({ action: 'syncInfo' });
  if (!j.version || j.version < 2) throw new Error('VIEJO');
  return j;
}

let pending = false;

export async function syncNow({ firstTime } = {}) {
  if (!syncEnabled() && !firstTime) return;
  if (syncState.running) { pending = true; return; }
  syncState.running = true;
  syncState.error = null;
  refresh();
  const startedAt = new Date().toISOString();
  try {
    if (!data.settings.syncedOnce) {
      await firstSync();
    } else {
      const res = await post({ action: 'sync', since: data.settings.syncRev || 0, changes: localChanges(data.settings.syncPushedAt || '') });
      await applyRemote(res.records);
      await setSetting('syncRev', res.rev);
    }
    await setSetting('syncPushedAt', startedAt);
    await setSetting('lastSync', new Date().toISOString());
  } catch (e) {
    syncState.error = e.message === 'VIEJO' ? 'Actualiza el script de Google (ver guía)' : e.message;
  } finally {
    syncState.running = false;
    refresh();
    if (pending) { pending = false; schedule(); }
  }
}

async function firstSync() {
  const info = await cloudInfo();
  const localTx = data.transactions.length;
  if (info.count === 0) {
    // La nube está vacía: este dispositivo sube todo.
    const res = await post({ action: 'sync', since: 0, changes: localChanges('') });
    await setSetting('syncRev', res.rev);
  } else if (localTx === 0 || confirm(
    `La nube ya tiene ${info.transactions} movimientos (de tu otro dispositivo).\n\n`
    + `Este dispositivo tiene ${localTx}. ¿Reemplazar los datos de ESTE dispositivo por los de la nube?\n\n`
    + 'Cancelar = no sincronizar por ahora.')) {
    const res = await post({ action: 'sync', since: 0, changes: [] });
    await replaceWithRemote(res.records);
    await setSetting('syncRev', res.rev);
  } else {
    await setSetting('syncEnabled', false);
    throw new Error('Sincronización cancelada');
  }
  await setSetting('syncedOnce', true);
}

// Después de cada cambio, sincroniza a los pocos segundos (agrupa varios cambios seguidos).
let timer = null;
function schedule() {
  if (!syncEnabled() || !data.settings.syncedOnce) return;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow(), 4000);
}

let lastSeen = '';
onChange(() => {
  if (syncState.running) return;
  const stamp = latestLocalStamp();
  if (stamp > lastSeen) { lastSeen = stamp; schedule(); }
});

function latestLocalStamp() {
  let max = data.settings.sharedUpdatedAt || '';
  for (const s of ['accounts', 'categories', 'transactions', 'recurring', 'shopping']) {
    for (const o of data[s]) if ((o.updatedAt || '') > max) max = o.updatedAt;
  }
  for (const at of Object.values(data.settings.tombstones || {})) if (at > max) max = at;
  return max;
}

export function initSync() {
  lastSeen = latestLocalStamp();
  syncNow();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
}
