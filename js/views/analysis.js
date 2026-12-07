// Análisis: en qué se va el dinero, tendencia de 6 meses, presupuestos y pistas para mejorar.
import { data } from '../store.js';
import { monthTotals, byCategory, txInMonth, monthlyEquivalent } from '../calc.js';
import { money, money0, pct } from '../format.js';
import { shiftMonth, monthShort, currentMonth, today, daysInMonth, monthLabel } from '../dates.js';
import { viewState, esc } from '../ui.js';
import { monthNav, statTrio, topSegments, progress } from '../components.js';
import { donut, bars } from '../charts.js';

export function render() {
  const mk = viewState.month;
  const prev = shiftMonth(mk, -1);
  const t = monthTotals(mk);
  const tp = monthTotals(prev);
  const cats = byCategory(mk);
  const prevByCat = new Map(byCategory(prev).map((c) => [c.id, c.total]));

  const trend = [-5, -4, -3, -2, -1, 0].map((i) => {
    const m = shiftMonth(mk, i);
    return { label: monthShort(m), ...monthTotals(m) };
  });

  return `<header class="top"><h1>Análisis</h1></header>
    ${monthNav(mk)}

    <section class="card">
      ${statTrio(t)}
      ${t.rate !== null ? `<p class="small muted mt">Tasa de ahorro: <b class="${t.rate < 0 ? 'neg' : 'inc'}">${pct(t.rate)}</b> de lo que te entró.</p>` : ''}
      ${tp.expense > 0 ? `<p class="small muted">${compareLine(t.expense, tp.expense, monthLabel(prev).split(' ')[0])}</p>` : ''}
    </section>

    <section class="card">
      <h2>¿En qué se va tu dinero?</h2>
      ${cats.length ? `
        <div class="center-donut">${donut(topSegments(cats, 6), { size: 170, stroke: 22, center: `<b>${money0(t.expense)}</b><span>gastos</span>` })}</div>
        <div class="cat-lines">${cats.map((c) => catLine(c, t.expense, prevByCat.get(c.id) || 0)).join('')}</div>`
      : '<p class="empty">No hay gastos en este mes.</p>'}
    </section>

    <section class="card">
      <h2>Últimos 6 meses</h2>
      ${bars(trend)}
      <div class="bars-legend"><span><i style="background:var(--inc)"></i>Ingresos</span><span><i style="background:var(--exp)"></i>Gastos</span></div>
    </section>

    ${budgetsCard(mk)}

    <section class="card">
      <h2>Pistas para mejorar</h2>
      <ul class="insights">${insights(mk, t, cats, prevByCat).join('')}</ul>
    </section>`;
}

function compareLine(now, before, prevName) {
  const d = (now - before) / before;
  if (Math.abs(d) < 0.02) return `Gastaste casi lo mismo que en ${prevName}.`;
  return d > 0
    ? `Gastaste <b class="neg">${pct(d)} más</b> que en ${prevName} (${money0(before)}).`
    : `Gastaste <b class="inc">${pct(-d)} menos</b> que en ${prevName} (${money0(before)}). 👏`;
}

function catLine(c, total, before) {
  let delta = '';
  if (before > 0) {
    const d = (c.total - before) / before;
    if (Math.abs(d) >= 0.05) delta = `<span class="${d > 0 ? 'neg' : 'inc'}">${d > 0 ? '▲' : '▼'} ${pct(Math.abs(d))} vs mes anterior</span>`;
  } else {
    delta = '<span>nuevo este mes</span>';
  }
  return `<div class="cat-line">
    <span class="tx-icon" style="--c:${c.cat.color}">${c.cat.emoji}</span>
    <div class="row-main">
      <div class="cl-top"><b>${esc(c.cat.name)}</b><b>${money(c.total)}</b></div>
      <div class="bar"><i style="width:${total ? (c.total / total * 100).toFixed(1) : 0}%;background:${c.cat.color}"></i></div>
      <div class="cl-sub"><span>${pct(total ? c.total / total : 0)} del gasto</span>${delta}</div>
    </div>
  </div>`;
}

function budgetsCard(mk) {
  const withBudget = data.categories.filter((c) => c.type === 'expense' && !c.archived && Number(c.budget) > 0);
  if (!withBudget.length) {
    return `<a class="card banner" href="#/categorias"><b>Ponte presupuestos 🎯</b>
      <span>Define cuánto quieres gastar al mes en comida, salidas, etc. y aquí verás si vas bien.</span></a>`;
  }
  const spent = new Map(byCategory(mk).map((c) => [c.id, c.total]));
  return `<section class="card"><div class="card-head"><h2>Presupuestos</h2><a class="link" href="#/categorias">Editar</a></div>
    ${withBudget.map((c) => {
      const s = spent.get(c.id) || 0;
      const b = Number(c.budget);
      const left = b - s;
      return `<div class="budget"><div class="cl-top"><span>${c.emoji} ${esc(c.name)}</span><span class="small">${money0(s)} / ${money0(b)}</span></div>
        ${progress(s / b, left >= 0 ? `Te quedan ${money0(left)}` : `<span class="neg">Te pasaste por ${money0(-left)}</span>`)}</div>`;
    }).join('')}</section>`;
}

function insights(mk, t, cats, prevByCat) {
  const out = [];
  const isCurrent = mk === currentMonth();
  const days = isCurrent ? Number(today().slice(8, 10)) : daysInMonth(mk);

  if (t.expense > 0) {
    const daily = t.expense / days;
    out.push(`<li><span>📅</span><div>Gastas en promedio <b>${money0(daily)} al día</b>.${isCurrent
      ? ` A este ritmo cerrarás el mes en <b>${money0(daily * daysInMonth(mk))}</b>${t.income > 0 ? ` (${pct(daily * daysInMonth(mk) / t.income)} de tus ingresos)` : ''}.`
      : ''}</div></li>`);
  }

  if (t.rate !== null) {
    out.push(t.rate >= 0.2
      ? `<li><span>💪</span><div>Estás ahorrando el <b>${pct(t.rate)}</b> de lo que entra. ¡Excelente!</div></li>`
      : `<li><span>🎯</span><div>Ahorraste el <b>${pct(Math.max(0, t.rate))}</b>. Una meta sana es guardar <b>al menos 10–20%</b> de cada ingreso apenas lo recibes.</div></li>`);
  } else if (t.expense > 0) {
    out.push('<li><span>💼</span><div>Registra también tus <b>ingresos</b> (salario, extras) para saber cuánto te queda y tu tasa de ahorro.</div></li>');
  }

  const threshold = Number(data.settings.smallExpense) || 150;
  const small = txInMonth(mk).filter((x) => x.type === 'expense' && x.amount < threshold);
  if (small.length >= 5) {
    const sum = small.reduce((s, x) => s + x.amount, 0);
    out.push(`<li><span>🐜</span><div><b>Gastos hormiga:</b> ${small.length} gastos de menos de ${money0(threshold)} suman <b>${money0(sum)}</b>
      (${pct(t.expense ? sum / t.expense : 0)} de tus gastos). Son los más fáciles de recortar.</div></li>`);
  }

  let grown = null;
  for (const c of cats) {
    const before = prevByCat.get(c.id) || 0;
    if (before > 0 && c.total - before > (grown?.diff || 0)) grown = { c, diff: c.total - before, before };
  }
  if (grown && grown.diff > 200) {
    out.push(`<li><span>📈</span><div><b>${grown.c.cat.emoji} ${esc(grown.c.cat.name)}</b> fue lo que más creció: ${money0(grown.diff)} más que el mes anterior.</div></li>`);
  }

  const fixed = data.recurring.filter((r) => r.active !== false && r.type !== 'income').reduce((s, r) => s + monthlyEquivalent(r), 0);
  if (fixed > 0) {
    out.push(`<li><span>🔁</span><div>Tus pagos fijos suman <b>${money0(fixed)} al mes</b>${t.income > 0 ? ` (${pct(fixed / t.income)} de lo que te entró)` : ''}.
      Revisa si hay suscripciones que ya no usas.</div></li>`);
  } else {
    out.push('<li><span>🔁</span><div>Agrega tus <a class="link" href="#/pagos">pagos fijos</a> (renta, internet, Netflix…) para ver cuánto de tu dinero ya está comprometido cada mes.</div></li>');
  }

  if (!out.length) out.push('<li><span>✍️</span><div>Registra tus movimientos por unos días y aquí aparecerán recomendaciones.</div></li>');
  return out;
}
