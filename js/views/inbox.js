// Bandeja "Por confirmar": movimientos que llegaron por correo de BAC.
import { data } from '../store.js';
import { accById, catById } from '../calc.js';
import { money, usd } from '../format.js';
import { dayLabel } from '../dates.js';
import { on, esc, toast } from '../ui.js';
import { inbox, bacConfigured, refreshInbox, suggestion, isComplete, possibleDuplicate, quickConfirm, linkDuplicate, dismiss, afterSaved, amountInLps } from '../bac.js';
import { openQuickAdd } from './quickadd.js';

const TYPE_LABEL = { compra: 'Compra con tarjeta', transferencia: 'Transferencia', deposito: 'Depósito', retiro: 'Retiro en cajero', otro: 'Movimiento' };

export function render() {
  const head = `<header class="top sub"><a class="back" href="#/">‹ Inicio</a>
    <div class="top-row"><h1>Por confirmar</h1>
      <button class="btn small" data-action="inboxRefresh" ${inbox.loading ? 'disabled' : ''}>${inbox.loading ? 'Buscando…' : '↻ Revisar'}</button></div></header>`;
  if (!bacConfigured()) {
    return `${head}<a class="card banner" href="#/ajustes"><b>Conecta tus alertas de BAC</b>
      <span>Así cada compra con tarjeta aparece aquí sola y solo eliges la categoría.</span></a>`;
  }
  const err = inbox.error ? `<div class="card alert">No se pudo revisar: ${esc(inbox.error)}</div>` : '';
  if (!inbox.items.length) {
    return `${head}${err}<p class="empty">${inbox.loading ? 'Revisando tus correos de BAC…' : '🎉 Todo al día. Cuando BAC te mande una alerta, aparecerá aquí.'}</p>`;
  }
  const ready = readyItems().length;
  return `${head}${err}
    <p class="muted small intro">Toca un movimiento para revisarlo. Los que ya tienen ✓ se confirman de un toque: la app recuerda la categoría que eliges para cada comercio.</p>
    ${ready >= 2 ? `<button class="btn block primary" data-action="inboxConfirmAll">✓ Confirmar los ${ready} que ya están listos</button>` : ''}
    ${inbox.items.map(itemCard).join('')}`;
}

function itemCard(item) {
  const s = suggestion(item);
  const complete = isComplete(s);
  const dup = possibleDuplicate(item);
  const cat = s.type !== 'transfer' && s.categoryId ? catById(s.categoryId) : null;
  const acc = accById(s.accountId);
  const to = accById(s.toAccountId);
  const amount = item.moneda === 'USD' ? `${usd(item.monto)} <span class="xs muted">≈ ${money(amountInLps(item))}</span>` : money(item.monto);
  const where = s.type === 'transfer' ? `${acc?.name ?? '?'} → ${to?.name ?? '?'}` : (acc?.name ?? `Tarjeta ****${item.digitos || '?'}`);
  return `<section class="card inbox-item">
    <button class="inbox-main" data-action="inboxOpen" data-id="${item.id}">
      <span class="tx-icon" style="--c:${cat?.color || '#64748b'}">${cat?.emoji || (s.type === 'transfer' ? '🔁' : '🏦')}</span>
      <span class="tx-main"><span class="tx-title">${esc(item.descripcion || TYPE_LABEL[item.tipo])}</span>
        <span class="tx-sub">${TYPE_LABEL[item.tipo] || ''} · ${esc(where)} · ${item.fecha ? dayLabel(item.fecha) : ''} ${item.hora || ''}</span>
        ${cat ? `<span class="tx-sub">Categoría: ${esc(cat.name)}</span>` : ''}</span>
      <span class="tx-amt ${s.type}">${amount}</span>
    </button>
    ${dup ? `<div class="note">¿Ya lo anotaste? Tienes <b>${esc(dup.note || catById(dup.categoryId)?.name || 'un movimiento')}</b> por ${money(dup.amount)} (${dayLabel(dup.date).toLowerCase()}).
        <div class="inbox-actions"><button class="btn small" data-action="inboxLink" data-id="${item.id}" data-tx="${dup.id}">Es el mismo</button></div></div>` : ''}
    <div class="inbox-actions">
      <button class="btn small" data-action="inboxDismiss" data-id="${item.id}">Descartar</button>
      ${complete
        ? `<button class="btn small primary" data-action="inboxConfirm" data-id="${item.id}">✓ Confirmar</button>`
        : `<button class="btn small primary" data-action="inboxOpen" data-id="${item.id}">Elegir ${s.accountId ? 'categoría' : 'cuenta y categoría'}</button>`}
    </div>
  </section>`;
}

const find = (id) => inbox.items.find((i) => i.id === id);
// Listos = la app ya sabe cuenta y categoría, y no parecen duplicados de algo anotado a mano.
const readyItems = () => inbox.items.filter((i) => isComplete(suggestion(i)) && !possibleDuplicate(i));

on({
  inboxConfirmAll: async () => {
    const list = readyItems();
    if (!list.length || !confirm(`¿Confirmar ${list.length} movimientos con la cuenta y categoría sugeridas?`)) return;
    for (const item of list) await quickConfirm(item);
    toast(`${list.length} confirmados ✓`);
  },
  inboxRefresh: () => refreshInbox(true),
  inboxOpen: ({ id }) => {
    const item = find(id);
    if (!item) return;
    const s = suggestion(item);
    const hint = !s.accountId && item.digitos
      ? `Tarjeta ****${item.digitos}: elige a qué cuenta pertenece y la recordaré.`
      : item.tipo === 'transferencia' ? 'BAC no dice a quién fue. Si pagaste la tarjeta, usa "Transferir" hacia la Tarjeta.' : '';
    openQuickAdd({ ...s, hint, bacId: item.id, onSaved: (tx) => afterSaved(item, tx) });
  },
  inboxConfirm: async ({ id }) => {
    const item = find(id);
    if (!item) return;
    await quickConfirm(item);
    toast('Confirmado ✓');
  },
  inboxDismiss: async ({ id }) => {
    const item = find(id);
    if (!item) return;
    await dismiss(item);
    toast('Descartado');
  },
  inboxLink: async ({ id, tx }) => {
    const item = find(id);
    const t = data.transactions.find((x) => x.id === tx);
    if (!item || !t) return;
    await linkDuplicate(item, t);
    toast('Listo, no se duplicó');
  },
});
