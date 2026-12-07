// Pantalla de inicio: cuánto tienes, tarjeta, el mes en curso y lo que viene.
import { data } from '../store.js';
import {
  activeAccounts, balance, liquid, creditDebt, monthTotals, byCategory, cardInfo,
  upcoming, catById, sortTx, recurringInLps, NO_CAT,
} from '../calc.js';
import { money, money0, usd, pct } from '../format.js';
import { currentMonth, monthLabel, shortDate, today, diffDays, dayLabel } from '../dates.js';
import { esc } from '../ui.js';
import { txRow, topSegments, legend, progress, statTrio } from '../components.js';
import { donut } from '../charts.js';
import { inbox, bacConfigured } from '../bac.js';

function inboxBanner() {
  if (!bacConfigured()) return '';
  const n = inbox.items.length;
  if (n) {
    return `<a class="card banner inbox-banner" href="#/bandeja"><b>📬 ${n} ${n === 1 ? 'movimiento' : 'movimientos'} de BAC por confirmar</b>
      <span>Llegaron por correo. Toca para revisarlos.</span></a>`;
  }
  if (inbox.error) return `<a class="card banner warn" href="#/bandeja"><b>No se pudo revisar BAC</b><span>${esc(inbox.error)}</span></a>`;
  return '';
}

export function render() {
  const mk = currentMonth();
  const t = monthTotals(mk);
  const accs = activeAccounts();
  const liq = liquid();
  const debt = creditDebt();
  const cats = byCategory(mk);
  const up = upcoming(10);
  const recent = sortTx(data.transactions).slice(0, 6);
  const fresh = data.transactions.length === 0 && accs.every((a) => !Number(a.initialBalance));
  const lastBackup = data.settings.lastBackup;
  const needBackup = data.transactions.length >= 20 && (!lastBackup || diffDays(lastBackup.slice(0, 10), today()) > 14);

  return `
  <header class="top"><div><div class="eyebrow">${monthLabel(mk)}</div><h1>Mis finanzas</h1></div></header>

  ${inboxBanner()}

  ${fresh ? `<a class="card banner" href="#/cuentas">
      <b>Empieza aquí 👋</b>
      <span>Escribe cuánto tienes hoy en efectivo y en tu débito, y cuánto debes en la tarjeta. Después registra cada gasto con el botón <b>+</b>.</span>
    </a>` : ''}

  <section class="card hero">
    <div class="eyebrow">Dinero disponible</div>
    <div class="big">${money(liq)}</div>
    <div class="muted small">${debt > 0.004 ? `Si pagas la tarjeta hoy te quedan <b>${money(liq - debt)}</b>` : 'Tarjeta en cero ✓'}</div>
    <div class="acc-row">${accs.map((a) => {
      const b = balance(a);
      const shown = a.type === 'credit' ? `${b < -0.004 ? 'Debes ' : ''}${money(Math.abs(b))}` : money(b);
      return `<a class="acc-pill" href="#/cuentas"><span>${esc(a.name)}</span><b class="${b < -0.004 ? 'neg' : ''}">${shown}</b></a>`;
    }).join('')}</div>
  </section>

  ${accs.filter((a) => a.type === 'credit').map(cardWidget).join('')}

  <section class="card">
    <div class="card-head"><h2>Este mes</h2><a href="#/analisis" class="link">Ver análisis</a></div>
    ${statTrio(t)}
    ${t.income > 0 ? progress(t.expense / t.income, `Has gastado el ${pct(t.expense / t.income)} de lo que te entró`) : ''}
    ${cats.length
      ? `<div class="donut-wrap">${donut(topSegments(cats), { size: 132, stroke: 18, center: `<b>${money0(t.expense)}</b><span>gastado</span>` })}${legend(topSegments(cats), t.expense)}</div>`
      : '<p class="empty">Aún no hay gastos este mes. Toca <b>+</b> para registrar el primero.</p>'}
  </section>

  ${up.length ? upcomingCard(up) : ''}

  <section class="card">
    <div class="card-head"><h2>Últimos movimientos</h2><a href="#/movimientos" class="link">Ver todos</a></div>
    ${recent.length ? `<div class="tx-list">${recent.map(txRow).join('')}</div>` : '<p class="empty">Nada por aquí todavía.</p>'}
  </section>

  ${needBackup ? `<a class="card banner warn" href="#/ajustes"><b>Haz un respaldo 💾</b>
      <span>Tus datos viven solo en este dispositivo. Guarda una copia de vez en cuando.</span></a>` : ''}`;
}

function cardWidget(a) {
  const c = cardInfo(a);
  const utilCls = c.util >= 0.3 ? 'over' : c.util >= 0.1 ? 'warn' : '';
  let status;
  if (c.debt <= 0.004) {
    status = `<div class="ok">✅ Utilización 0%. Próximo corte: ${shortDate(c.cutoff)}.</div>`;
  } else if (c.daysToCutoff === 0) {
    status = `<div class="alert">⚠️ <b>Hoy es el corte.</b> Si aún no pagaste los <b>${money(c.debt)}</b>, hazlo cuanto antes.</div>`;
  } else if (c.daysToPay <= 0) {
    status = `<div class="alert">⏰ <b>Hoy</b> es tu día para pagar <b>${money(c.debt)}</b> (el corte es ${dayLabel(c.cutoff).toLowerCase()}, ${shortDate(c.cutoff)}).</div>`;
  } else {
    status = `<div class="${c.daysToPay <= 3 ? 'alert' : 'note'}">Paga <b>${money(c.debt)}</b> el <b>${shortDate(c.payBefore)}</b>
      (${c.daysToPay === 1 ? 'mañana' : `en ${c.daysToPay} días`}) para que el corte del ${shortDate(c.cutoff)} salga en 0%.</div>`;
  }
  return `<section class="card cc">
    <div class="cc-head"><h2>💳 ${esc(a.name)}</h2><div class="muted xs">Corte día ${a.statementDay || 18} · Fecha límite de pago día ${a.dueDay || 9}</div></div>
    <div class="cc-top"><div><div class="eyebrow">Deuda actual</div><div class="debt">${money(c.debt)}</div></div>
      <div class="right"><div class="eyebrow">Uso</div><div class="debt">${pct(c.util)}</div></div></div>
    ${c.limit ? `<div class="progress"><div class="bar ${utilCls}"><i style="width:${Math.min(100, c.util * 100).toFixed(1)}%"></i></div>
      <div class="lbl">Límite ${usd(a.limitUSD)} ≈ ${money0(c.limit)}</div></div>` : ''}
    ${status}
  </section>`;
}

function upcomingCard(list) {
  const t = today();
  return `<section class="card">
    <div class="card-head"><h2>Próximos pagos</h2><a href="#/pagos" class="link">Ver todos</a></div>
    <div class="tx-list">${list.map((r) => {
      const cat = catById(r.categoryId) || NO_CAT;
      const late = r.nextDate < t;
      const amount = r.currency === 'USD' ? `${usd(r.amount)}<span class="xs muted">≈ ${money0(recurringInLps(r))}</span>` : money(r.amount);
      return `<div class="tx">
        <span class="tx-icon" style="--c:${cat.color}">${cat.emoji}</span>
        <span class="tx-main"><span class="tx-title">${esc(r.name)}</span>
          <span class="tx-sub ${late ? 'neg' : ''}">${late ? 'Vencido · ' : ''}${dayLabel(r.nextDate)}</span></span>
        <span class="tx-amt ${r.type}">${amount}</span>
        <button class="btn small primary" data-action="payRecurring" data-id="${r.id}">${r.type === 'income' ? 'Recibí' : 'Pagué'}</button>
      </div>`;
    }).join('')}</div>
  </section>`;
}
