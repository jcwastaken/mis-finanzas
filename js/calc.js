// Cálculos: saldos, totales del mes, tarjeta de crédito y pagos fijos.
import { data } from './store.js';
import { today, addDays, shiftMonth, dateInMonth, diffDays, addMonthsKeepDay } from './dates.js';

export const accById = (id) => data.accounts.find((a) => a.id === id);
export const catById = (id) => data.categories.find((c) => c.id === id);
export const usdRate = () => Number(data.settings.usdRate) || 1;
export const NO_CAT = { name: 'Sin categoría', emoji: '❔', color: '#64748b' };

export const activeAccounts = () =>
  data.accounts.filter((a) => !a.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

// Saldo de una cuenta. En la tarjeta de crédito un saldo negativo = deuda.
export function balance(acc) {
  let b = Number(acc.initialBalance) || 0;
  for (const t of data.transactions) {
    if (t.accountId === acc.id) b += t.type === 'income' ? t.amount : -t.amount;
    if (t.type === 'transfer' && t.toAccountId === acc.id) b += t.amount;
  }
  return b;
}

// Dinero disponible: efectivo + débito + ahorros (sin contar tarjetas).
export const liquid = () => activeAccounts().filter((a) => a.type !== 'credit').reduce((s, a) => s + balance(a), 0);
export const creditDebt = () => activeAccounts().filter((a) => a.type === 'credit').reduce((s, a) => s + Math.max(0, -balance(a)), 0);

export const sortTx = (list) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));

export const txInMonth = (mk) => data.transactions.filter((t) => t.date.startsWith(mk));

export function monthTotals(mk) {
  let income = 0, expense = 0;
  for (const t of txInMonth(mk)) {
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  }
  return { income, expense, net: income - expense, rate: income > 0 ? (income - expense) / income : null };
}

export function byCategory(mk, type = 'expense') {
  const map = new Map();
  for (const t of txInMonth(mk)) if (t.type === type) map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
  return [...map]
    .map(([id, total]) => ({ id, total, cat: catById(id) || NO_CAT }))
    .sort((a, b) => b.total - a.total);
}

// Categorías ordenadas por uso en los últimos 90 días (las que más usas salen primero).
export function categoryUsage(type) {
  const since = addDays(today(), -90);
  const counts = {};
  for (const t of data.transactions) if (t.type === type && t.date >= since) counts[t.categoryId] = (counts[t.categoryId] || 0) + 1;
  return data.categories
    .filter((c) => c.type === type && !c.archived)
    .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0) || (a.order ?? 0) - (b.order ?? 0));
}

// Tarjeta de crédito: próximo corte y día en que conviene pagar para reportar 0% de uso.
export function cardInfo(acc) {
  const ref = today();
  const sd = Number(acc.statementDay) || 18;
  const mk = ref.slice(0, 7);
  const cutoff = Number(ref.slice(8, 10)) <= sd ? dateInMonth(mk, sd) : dateInMonth(shiftMonth(mk, 1), sd);
  const payBefore = addDays(cutoff, -(Number(acc.payBeforeDays ?? 1)));
  const debt = Math.max(0, -balance(acc));
  const limit = (Number(acc.limitUSD) || 0) * usdRate();
  return {
    debt, limit, util: limit ? debt / limit : 0,
    cutoff, payBefore,
    daysToCutoff: diffDays(ref, cutoff),
    daysToPay: diffDays(ref, payBefore),
  };
}

// ---------- Pagos fijos ----------
const PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, monthly: 1, yearly: 1 / 12 };
export const FREQ_LABEL = { weekly: 'Cada semana', biweekly: 'Cada 2 semanas', monthly: 'Cada mes', yearly: 'Cada año' };

export const recurringInLps = (r) => (r.currency === 'USD' ? r.amount * usdRate() : r.amount);
export const monthlyEquivalent = (r) => recurringInLps(r) * (PER_MONTH[r.frequency] ?? 1);

export function advance(r) {
  switch (r.frequency) {
    case 'weekly': return addDays(r.nextDate, 7);
    case 'biweekly': return addDays(r.nextDate, 14);
    case 'yearly': return addMonthsKeepDay(r.nextDate, 12, r.day);
    default: return addMonthsKeepDay(r.nextDate, 1, r.day);
  }
}

export function upcoming(days = 10) {
  const limit = addDays(today(), days);
  return data.recurring
    .filter((r) => r.active !== false && r.nextDate <= limit)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}
