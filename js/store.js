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
  emit();
}

export async function setSetting(key, value) {
  await db.put('settings', { key, value });
  data.settings[key] = value;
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
