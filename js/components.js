// Piezas de interfaz que se repiten en varias pantallas.
import { accById, catById, NO_CAT } from './calc.js';
import { money, money0, usd, pct } from './format.js';
import { monthLabel, currentMonth } from './dates.js';
import { esc } from './ui.js';

export function txRow(t) {
  const acc = accById(t.accountId);
  let icon, title, sub, color;
  if (t.type === 'transfer') {
    icon = '🔁'; color = '#64748b';
    title = t.note || 'Transferencia';
    sub = `${acc?.name ?? '?'} → ${accById(t.toAccountId)?.name ?? '?'}`;
  } else {
    const cat = catById(t.categoryId) || NO_CAT;
    icon = cat.emoji; color = cat.color;
    title = t.note || cat.name;
    sub = [t.note ? cat.name : null, acc?.name].filter(Boolean).join(' · ');
  }
  const sign = t.type === 'expense' ? '-' : t.type === 'income' ? '+' : '';
  const orig = t.origCurrency === 'USD' ? `<span class="xs muted">${usd(t.origAmount)}</span>` : '';
  return `<button class="tx" data-action="editTx" data-id="${t.id}">
    <span class="tx-icon" style="--c:${color}">${icon}</span>
    <span class="tx-main"><span class="tx-title">${esc(title)}</span><span class="tx-sub">${esc(sub)}</span></span>
    <span class="tx-amt ${t.type}">${sign}${money(t.amount)}${orig}</span>
  </button>`;
}

// Agrupa las categorías más grandes y junta el resto en "Otras".
export function topSegments(cats, n = 5) {
  const top = cats.slice(0, n).map((c) => ({ value: c.total, color: c.cat.color, label: c.cat.name, emoji: c.cat.emoji }));
  const rest = cats.slice(n).reduce((s, c) => s + c.total, 0);
  if (rest > 0) top.push({ value: rest, color: '#94a3b8', label: 'Otras', emoji: '…' });
  return top;
}

export function legend(segments, total) {
  return `<ul class="legend">${segments.map((s) => `<li>
    <span class="dot" style="--c:${s.color}"></span>
    <span class="name">${s.emoji} ${esc(s.label)}</span>
    <span class="val">${total ? pct(s.value / total) : ''}</span>
  </li>`).join('')}</ul>`;
}

export function progress(frac, label, { warnAt = 0.8 } = {}) {
  const cls = frac > 1 ? 'over' : frac >= warnAt ? 'warn' : '';
  return `<div class="progress"><div class="bar ${cls}"><i style="width:${Math.min(100, frac * 100).toFixed(1)}%"></i></div>${label ? `<div class="lbl">${label}</div>` : ''}</div>`;
}

export const monthNav = (mk) => `<div class="month-nav">
  <button class="icon-btn" data-action="prevMonth" aria-label="Mes anterior">‹</button>
  <span>${monthLabel(mk)}</span>
  <button class="icon-btn" data-action="nextMonth" aria-label="Mes siguiente" ${mk >= currentMonth() ? 'disabled' : ''}>›</button>
</div>`;

export const subHeader = (title) => `<header class="top sub"><a class="back" href="#/mas">‹ Más</a><h1>${title}</h1></header>`;

export const statTrio = (t) => `<div class="stats3">
  <div><div class="eyebrow">Ingresos</div><div class="stat inc">${money0(t.income)}</div></div>
  <div><div class="eyebrow">Gastos</div><div class="stat exp">${money0(t.expense)}</div></div>
  <div><div class="eyebrow">Te queda</div><div class="stat ${t.net < 0 ? 'exp' : ''}">${money0(t.net)}</div></div>
</div>`;
