// Conexión con el script de Google que lee las alertas de BAC (ver apps-script/).
// Trae los movimientos "por confirmar", sugiere cuenta y categoría, y aprende de lo que eliges.
import { data, save, setSetting } from './store.js';
import { activeAccounts, catById, usdRate } from './calc.js';
import { diffDays } from './dates.js';
import { round2 } from './format.js';
import { refresh } from './ui.js';

export const inbox = { items: [], loading: false, error: null, lastFetch: 0 };

export const bacConfigured = () => !!(data.settings.bacUrl && data.settings.bacKey);

async function call(params, { url = data.settings.bacUrl, key = data.settings.bacKey } = {}) {
  const u = new URL(url);
  u.searchParams.set('key', key);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  let res;
  try {
    res = await fetch(u.toString(), { redirect: 'follow', cache: 'no-store' });
  } catch {
    throw new Error(navigator.onLine === false
      ? 'Sin conexión a internet'
      : 'Google no respondió. Revisa que la URL termine en /exec y que el acceso de la implementación sea "Cualquier persona"');
  }
  if (!res.ok) throw new Error(`Google respondió ${res.status}`);
  let j;
  try { j = await res.json(); } catch { throw new Error('La URL no es la del script (revisa que sea la de "Aplicación web")'); }
  if (!j.ok) throw new Error(j.error === 'clave' ? 'La clave no coincide con la del script' : (j.error || 'Error del script'));
  return j;
}

export const testConnection = (url, key) => call({ action: 'ping' }, { url, key });

// Marca movimientos en la hoja. Si no hay internet, queda en cola y se reintenta.
async function flushQueue() {
  const queue = data.settings.bacQueue || [];
  if (!queue.length) return;
  for (const status of ['confirmado', 'descartado']) {
    const ids = queue.filter((q) => q.status === status).map((q) => q.id);
    if (!ids.length) continue;
    await call({ action: 'mark', status, ids: ids.join(',') });
  }
  await setSetting('bacQueue', []);
}

async function mark(id, status) {
  inbox.items = inbox.items.filter((i) => i.id !== id);
  await setSetting('bacQueue', [...(data.settings.bacQueue || []).filter((q) => q.id !== id), { id, status }]);
  flushQueue().catch(() => {});
}

export async function refreshInbox(force = false) {
  if (!bacConfigured() || inbox.loading) return;
  if (!force && Date.now() - inbox.lastFetch < 30000) return;
  inbox.loading = true;
  refresh();
  try {
    await flushQueue().catch(() => {});
    const j = await call({ action: 'pending' });
    const queued = new Set((data.settings.bacQueue || []).map((q) => q.id));
    const linked = new Set(data.transactions.map((t) => t.bacId).filter(Boolean));
    // Si algo ya está registrado (por ejemplo, se confirmó sin internet), se vuelve a marcar.
    for (const i of j.items) if (linked.has(i.id) && !queued.has(i.id)) mark(i.id, 'confirmado');
    inbox.items = j.items.filter((i) => !queued.has(i.id) && !linked.has(i.id))
      .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
    inbox.error = null;
    inbox.lastFetch = Date.now();
  } catch (e) {
    inbox.error = e.message;
  } finally {
    inbox.loading = false;
    refresh();
  }
}

// ---------- Sugerencias ----------

// "CANVA I05073-39062787" → "CANVA"; "ELEVEN BARBER SHOP" → "ELEVEN BARBER SHOP"
export const merchantKey = (s) => String(s || '').toUpperCase()
  .replace(/[^A-ZÁÉÍÓÚÑÜ ]+/g, ' ').split(' ').filter((w) => w.length > 1).slice(0, 4).join(' ').trim();

export const amountInLps = (item) => round2(item.moneda === 'USD' ? item.monto * usdRate() : item.monto);

export function suggestion(item) {
  const accs = activeAccounts();
  const byType = (t) => accs.find((a) => a.type === t);
  const mapped = (data.settings.cardMap || {})[item.digitos];
  const accountId = accs.some((a) => a.id === mapped) ? mapped : null;
  const rule = (data.settings.merchantRules || {})[merchantKey(item.descripcion)];
  const categoryId = rule && catById(rule) ? rule : null;
  const base = { amount: item.monto, currency: item.moneda === 'USD' ? 'USD' : 'HNL', date: item.fecha, note: niceName(item.descripcion) };

  if (item.tipo === 'retiro') {
    return { ...base, type: 'transfer', accountId: accountId || byType('debit')?.id, toAccountId: byType('cash')?.id, note: item.descripcion };
  }
  if (item.tipo === 'deposito') {
    return { ...base, type: 'income', accountId: accountId || byType('debit')?.id, categoryId };
  }
  if (item.tipo === 'transferencia') {
    // Si es justo antes del corte de la tarjeta, probablemente es el pago de la tarjeta.
    const card = byType('credit');
    const day = Number(String(item.fecha).slice(8, 10));
    const sd = Number(card?.statementDay) || 18;
    const nearCutoff = card && day <= sd && sd - day <= 3;
    if (nearCutoff) return { ...base, type: 'transfer', accountId: accountId || byType('debit')?.id, toAccountId: card.id, note: 'Pago de tarjeta' };
    return { ...base, type: 'expense', accountId: accountId || byType('debit')?.id, categoryId, note: 'Transferencia' };
  }
  return { ...base, type: 'expense', accountId, categoryId };
}

export function isComplete(s) {
  if (!s.accountId) return false;
  if (s.type === 'transfer') return !!s.toAccountId && s.toAccountId !== s.accountId;
  return !!s.categoryId;
}

// Movimiento ya anotado a mano con el mismo monto (±1 día) y sin enlazar a una alerta.
export function possibleDuplicate(item) {
  const amt = amountInLps(item);
  return data.transactions.find((t) => !t.bacId && Math.abs(t.amount - amt) < 0.6 && item.fecha && Math.abs(diffDays(t.date, item.fecha)) <= 1);
}

const niceName = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

// ---------- Acciones ----------

// Después de guardar un movimiento que vino de BAC: aprender y marcarlo en la hoja.
export async function afterSaved(item, tx) {
  if (item.digitos && tx.accountId && item.tipo !== 'retiro') {
    const map = { ...(data.settings.cardMap || {}) };
    if (map[item.digitos] !== tx.accountId) { map[item.digitos] = tx.accountId; await setSetting('cardMap', map); }
  }
  const key = merchantKey(item.descripcion);
  if (key && tx.categoryId && (item.tipo === 'compra' || item.tipo === 'deposito')) {
    const rules = { ...(data.settings.merchantRules || {}) };
    if (rules[key] !== tx.categoryId) { rules[key] = tx.categoryId; await setSetting('merchantRules', rules); }
  }
  await mark(item.id, 'confirmado');
}

export async function quickConfirm(item) {
  const s = suggestion(item);
  const isUsd = s.currency === 'USD';
  const rate = usdRate();
  const tx = {
    type: s.type, amount: round2(isUsd ? s.amount * rate : s.amount),
    accountId: s.accountId, toAccountId: s.type === 'transfer' ? s.toAccountId : null,
    categoryId: s.type === 'transfer' ? null : s.categoryId,
    date: s.date, note: s.note, bacId: item.id, createdAt: new Date().toISOString(),
  };
  if (isUsd) Object.assign(tx, { origAmount: s.amount, origCurrency: 'USD', rate });
  await save('transactions', tx);
  await afterSaved(item, tx);
}

export async function linkDuplicate(item, tx) {
  await save('transactions', { ...tx, bacId: item.id });
  await mark(item.id, 'confirmado');
}

export const dismiss = (item) => mark(item.id, 'descartado');
