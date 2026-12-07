// Lista de movimientos del mes, agrupados por día, con buscador.
import { data } from '../store.js';
import { txInMonth, monthTotals, sortTx, catById, accById } from '../calc.js';
import { money } from '../format.js';
import { dayLabel, monthLabel } from '../dates.js';
import { viewState, esc } from '../ui.js';
import { txRow, monthNav, statTrio } from '../components.js';

export function render() {
  const mk = viewState.month;
  return `<header class="top"><h1>Movimientos</h1></header>
    ${monthNav(mk)}
    <section class="card compact">${statTrio(monthTotals(mk))}</section>
    <input id="search" class="search" type="search" placeholder="Buscar en todos los meses: nota, categoría o cuenta"
      value="${esc(viewState.search)}" autocomplete="off">
    <div id="tx-groups">${groups(mk)}</div>`;
}

export function mount(root) {
  const input = root.querySelector('#search');
  input.addEventListener('input', () => {
    viewState.search = input.value;
    root.querySelector('#tx-groups').innerHTML = groups(viewState.month);
  });
}

const searchText = (t) =>
  [t.note, catById(t.categoryId)?.name, accById(t.accountId)?.name, accById(t.toAccountId)?.name, String(t.amount)]
    .filter(Boolean).join(' ').toLowerCase();

function groups(mk) {
  const q = viewState.search.trim().toLowerCase();
  let list = q ? data.transactions.filter((t) => searchText(t).includes(q)) : txInMonth(mk);
  list = sortTx(list);
  if (!list.length) {
    return `<p class="empty">${q ? 'Sin resultados.' : `No hay movimientos en ${monthLabel(mk).toLowerCase()}. Toca <b>+</b> para agregar uno.`}</p>`;
  }
  const byDay = new Map();
  for (const t of list) {
    if (!byDay.has(t.date)) byDay.set(t.date, []);
    byDay.get(t.date).push(t);
  }
  return [...byDay].map(([day, txs]) => {
    const spent = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const label = q ? `${dayLabel(day)} ${day.slice(0, 4)}` : dayLabel(day);
    return `<div class="day-head"><span>${label}</span><span>${spent ? '-' + money(spent) : ''}</span></div>
      <div class="card tx-list">${txs.map(txRow).join('')}</div>`;
  }).join('');
}
