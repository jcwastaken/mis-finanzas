// Estado de la app: todo se carga en memoria al abrir y cada cambio se guarda en IndexedDB.
import * as db from './db.js';

export const STORES = ['accounts', 'categories', 'transactions', 'recurring', 'shopping'];
export const data = { accounts: [], categories: [], transactions: [], recurring: [], shopping: [], settings: {} };

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn());

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

export async function load() {
  for (const s of STORES) data[s] = await db.getAll(s);
  data.settings = Object.fromEntries((await db.getAll('settings')).map((r) => [r.key, r.value]));
  if (!data.settings.initialized) {
    await seed();
    return load();
  }
}

export async function save(store, obj) {
  if (!obj.id) obj.id = uid();
  obj.updatedAt = new Date().toISOString();
  await db.put(store, obj);
  const arr = data[store];
  const i = arr.findIndex((x) => x.id === obj.id);
  if (i >= 0) arr[i] = obj; else arr.push(obj);
  emit();
  return obj;
}

export async function remove(store, id) {
  await db.del(store, id);
  data[store] = data[store].filter((x) => x.id !== id);
  // Se recuerda el borrado para que la sincronización lo borre también en los otros dispositivos.
  const tomb = { ...(data.settings.tombstones || {}), [`${store}:${id}`]: new Date().toISOString() };
  await db.put('settings', { key: 'tombstones', value: tomb });
  data.settings.tombstones = tomb;
  emit();
}

// Ajustes que se comparten entre dispositivos (los demás, como la conexión, son de cada dispositivo).
export const SHARED_SETTINGS = ['usdRate', 'smallExpense', 'cardMap', 'merchantRules'];

export async function setSetting(key, value) {
  await db.put('settings', { key, value });
  data.settings[key] = value;
  if (SHARED_SETTINGS.includes(key)) {
    const now = new Date().toISOString();
    await db.put('settings', { key: 'sharedUpdatedAt', value: now });
    data.settings.sharedUpdatedAt = now;
  }
  emit();
}

// ---------- Sincronización ----------

// Todo lo que este dispositivo cambió después de `since` (texto ISO), listo para enviar.
export function localChanges(since = '') {
  const out = [];
  for (const store of STORES) {
    for (const obj of data[store]) {
      if (!since || (obj.updatedAt || '') > since) out.push({ store, id: obj.id, updatedAt: obj.updatedAt || '', deleted: false, data: obj });
    }
  }
  for (const [k, at] of Object.entries(data.settings.tombstones || {})) {
    if (!since || at > since) {
      const [store, id] = k.split(':');
      out.push({ store, id, updatedAt: at, deleted: true, data: null });
    }
  }
  const sharedAt = data.settings.sharedUpdatedAt || '1970-01-01T00:00:00.000Z';
  if (!since || sharedAt > since) {
    out.push({ store: 'settings', id: 'shared', updatedAt: sharedAt, deleted: false,
      data: Object.fromEntries(SHARED_SETTINGS.map((k) => [k, data.settings[k]])) });
  }
  return out;
}

// Aplica registros que vienen de la nube. Gana el más reciente.
export async function applyRemote(records) {
  let changed = false;
  for (const r of records) {
    if (r.store === 'settings') {
      if (r.id === 'shared' && r.data && (r.updatedAt || '') > (data.settings.sharedUpdatedAt || '')) {
        for (const k of SHARED_SETTINGS) {
          if (r.data[k] === undefined) continue;
          await db.put('settings', { key: k, value: r.data[k] });
          data.settings[k] = r.data[k];
        }
        await db.put('settings', { key: 'sharedUpdatedAt', value: r.updatedAt });
        data.settings.sharedUpdatedAt = r.updatedAt;
        changed = true;
      }
      continue;
    }
    if (!STORES.includes(r.store)) continue;
    const arr = data[r.store];
    const i = arr.findIndex((x) => x.id === r.id);
    const local = i >= 0 ? arr[i] : null;
    if (r.deleted) {
      if (local && (local.updatedAt || '') <= r.updatedAt) {
        await db.del(r.store, r.id);
        data[r.store] = arr.filter((x) => x.id !== r.id);
        changed = true;
      }
    } else if (r.data && (!local || (local.updatedAt || '') < (r.updatedAt || ''))) {
      await db.put(r.store, r.data);
      if (i >= 0) arr[i] = r.data; else arr.push(r.data);
      changed = true;
    }
  }
  if (changed) emit();
  return changed;
}

// Reemplaza los datos de este dispositivo por los de la nube (primera sincronización de un dispositivo nuevo).
export async function replaceWithRemote(records) {
  for (const s of STORES) {
    for (const obj of data[s]) await db.del(s, obj.id);
    data[s] = [];
  }
  await db.put('settings', { key: 'tombstones', value: {} });
  data.settings.tombstones = {};
  await db.put('settings', { key: 'sharedUpdatedAt', value: '' });
  data.settings.sharedUpdatedAt = '';
  await applyRemote(records);
  emit();
}

// ---------- Respaldo ----------
export function exportData() {
  return {
    app: 'mis-finanzas',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...Object.fromEntries(STORES.map((s) => [s, data[s]])),
    settings: data.settings,
  };
}

export async function importData(obj) {
  if (!obj || obj.app !== 'mis-finanzas' || !Array.isArray(obj.transactions) || !Array.isArray(obj.accounts)) {
    throw new Error('Ese archivo no es un respaldo de Mis Finanzas.');
  }
  await db.clearAll();
  for (const s of STORES) await db.bulkPut(s, obj[s] || []);
  const settings = { ...(obj.settings || {}), initialized: true };
  await db.bulkPut('settings', Object.entries(settings).map(([key, value]) => ({ key, value })));
  await load();
  emit();
}

export async function resetAll() {
  await db.clearAll();
  await load();
  emit();
}

// ---------- Datos iniciales ----------
const EXPENSE_CATS = [
  ['Comida', '🍔', '#f97316'], ['Supermercado', '🛒', '#22c55e'], ['Gasolina', '⛽', '#ef4444'],
  ['Transporte', '🚕', '#eab308'], ['Casa', '🏠', '#8b5cf6'], ['Servicios', '💡', '#0ea5e9'],
  ['Teléfono e internet', '📱', '#06b6d4'], ['Salud', '💊', '#ec4899'], ['Entretenimiento', '🎬', '#a855f7'],
  ['Suscripciones', '📺', '#6366f1'], ['Ropa', '👕', '#14b8a6'], ['Cuidado personal', '💈', '#f43f5e'],
  ['Educación', '📚', '#3b82f6'], ['Regalos', '🎁', '#d946ef'], ['Otros', '📦', '#64748b'],
];
const INCOME_CATS = [
  ['Salario', '💼', '#16a34a'], ['Extra', '💻', '#0d9488'], ['Regalo recibido', '🎁', '#84cc16'], ['Otros ingresos', '💰', '#65a30d'],
];

async function seed() {
  let order = 0;
  const cats = [
    ...EXPENSE_CATS.map(([name, emoji, color]) => ({ id: uid(), type: 'expense', name, emoji, color, budget: 0, order: order++ })),
    ...INCOME_CATS.map(([name, emoji, color]) => ({ id: uid(), type: 'income', name, emoji, color, order: order++ })),
  ];
  const accounts = [
    { id: uid(), name: 'Efectivo', type: 'cash', initialBalance: 0, order: 0 },
    { id: uid(), name: 'Débito', type: 'debit', initialBalance: 0, order: 1 },
    { id: uid(), name: 'Tarjeta de crédito', type: 'credit', initialBalance: 0, limitUSD: 900, statementDay: 18, dueDay: 9, payBeforeDays: 1, order: 2 },
  ];
  await db.bulkPut('categories', cats);
  await db.bulkPut('accounts', accounts);
  await db.bulkPut('settings', [
    { key: 'usdRate', value: 26.5 },
    { key: 'smallExpense', value: 150 },
    { key: 'lastAccountId', value: accounts[1].id },
    { key: 'initialized', value: true },
  ]);
}
