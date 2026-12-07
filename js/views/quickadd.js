// Registro rápido: monto → categoría → Guardar.
import { data, save, remove, setSetting } from '../store.js';
import { categoryUsage, accById, activeAccounts, advance, usdRate } from '../calc.js';
import { openSheet, setSheet, closeSheet, on, esc, toast, sheetIsOpen } from '../ui.js';
import { today, addDays, shortDate } from '../dates.js';
import { money, round2 } from '../format.js';

let s = null; // estado del formulario abierto

const rateNow = () => s?.rate || usdRate();
const numStr = (n) => (n === '' || n == null ? '' : String(round2(Number(n))));

export function openQuickAdd(o = {}) {
  const accs = activeAccounts();
  const last = accById(data.settings.lastAccountId);
  const defAcc = (last && !last.archived ? last : accs.find((a) => a.type === 'debit') || accs[0])?.id;
  let next;
  if (o.tx) {
    const t = o.tx;
    next = {
      base: t, id: t.id, type: t.type,
      amountStr: numStr(t.origCurrency === 'USD' ? t.origAmount : t.amount),
      currency: t.origCurrency || 'HNL', rate: t.rate || null,
      categoryId: t.categoryId, accountId: t.accountId, toAccountId: t.toAccountId,
      date: t.date, note: t.note || '',
    };
  } else {
    next = {
      base: {}, type: o.type || 'expense', amountStr: numStr(o.amount), currency: o.currency || 'HNL', rate: null,
      // Si quien abre el registro pasa accountId (aunque sea null, como una tarjeta desconocida), no se adivina.
      categoryId: o.categoryId || null, accountId: 'accountId' in o ? o.accountId : defAcc, toAccountId: o.toAccountId || null,
      date: o.date || today(), note: o.note || '', recurringId: o.recurringId, shoppingId: o.shoppingId,
      hint: o.hint || '', bacId: o.bacId, onSaved: o.onSaved,
    };
  }
  openSheet('', { onClose: () => { s = null; } });
  s = next;
  if (s.type === 'transfer') transferDefaults();
  setSheet(view());
}

function transferDefaults() {
  const accs = activeAccounts();
  if (!s.accountId || accById(s.accountId)?.type === 'credit') s.accountId = (accs.find((a) => a.type === 'debit') || accs[0])?.id;
  if (!s.toAccountId || s.toAccountId === s.accountId) {
    s.toAccountId = (accs.find((a) => a.type === 'credit' && a.id !== s.accountId) || accs.find((a) => a.id !== s.accountId))?.id;
  }
}

function fmtAmount(str) {
  if (!str) return '0';
  const [i, d] = str.split('.');
  const int = Number(i || 0).toLocaleString('en-US');
  return d !== undefined ? `${int}.${d}` : int;
}

const chip = (action, id, label, sel) =>
  `<button class="chip ${sel ? 'sel' : ''}" data-action="${action}" data-id="${id}">${esc(label)}</button>`;

const seg = (t, label) => `<button class="${s.type === t ? 'sel' : ''}" data-action="qaType" data-t="${t}">${label}</button>`;

function convLine() {
  const amt = parseFloat(s.amountStr || '0');
  return s.currency === 'USD' ? `≈ ${money(amt * rateNow())} <span class="xs">(a L ${rateNow()} por dólar)</span>` : '';
}

function view() {
  const accs = activeAccounts();
  const isTransfer = s.type === 'transfer';
  const t = today(), y = addDays(t, -1);
  const otherDate = s.date !== t && s.date !== y;
  const cats = isTransfer ? [] : categoryUsage(s.type);

  const middle = isTransfer
    ? `<div class="label-sm">Desde</div>
       <div class="chips">${accs.map((a) => chip('qaAcc', a.id, a.name, a.id === s.accountId)).join('')}</div>
       <div class="label-sm">Hacia</div>
       <div class="chips">${accs.map((a) => chip('qaTo', a.id, a.name, a.id === s.toAccountId)).join('')}</div>
       <p class="hint">Para pagar la tarjeta: desde <b>Débito</b> hacia <b>Tarjeta</b>.</p>`
    : `<div class="qa-cats">${cats.map((c) => `<button class="cat ${c.id === s.categoryId ? 'sel' : ''}" data-action="qaCat" data-id="${c.id}" style="--c:${c.color}">
          <span class="emoji">${c.emoji}</span><span class="lbl">${esc(c.name)}</span></button>`).join('')}</div>
       <div class="chips">${accs.map((a) => chip('qaAcc', a.id, a.name, a.id === s.accountId)).join('')}</div>`;

  return `<div class="qa">
    <div class="qa-head">
      <div class="seg">${seg('expense', 'Gasto')}${seg('income', 'Ingreso')}${seg('transfer', 'Transferir')}</div>
      <button class="icon-btn" data-action="closeSheet" aria-label="Cerrar">✕</button>
    </div>
    <div class="qa-amount ${s.type}">
      <button class="cur" data-action="qaCurrency" title="Cambiar moneda">${s.currency === 'USD' ? '$' : 'L'}</button>
      <span id="qa-amt">${fmtAmount(s.amountStr)}</span>
    </div>
    <div id="qa-conv">${convLine()}</div>
    ${middle}
    <div class="chips">
      ${chip('qaDate', t, 'Hoy', s.date === t)}${chip('qaDate', y, 'Ayer', s.date === y)}
      <label class="chip ${otherDate ? 'sel' : ''}">📅 ${otherDate ? shortDate(s.date) : 'Otra fecha'}<input type="date" id="qa-date" value="${s.date}" max="${addDays(t, 366)}"></label>
    </div>
    ${s.hint ? `<p class="hint">💡 ${esc(s.hint)}</p>` : ''}
    <input class="qa-note" id="qa-note" placeholder="Nota (opcional): ej. almuerzo con amigos" value="${esc(s.note)}" maxlength="80" autocomplete="off">
    <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']
      .map((k) => `<button data-action="qaKey" data-k="${k}" aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>`).join('')}</div>
    <div class="qa-actions">
      ${s.id ? '<button class="btn danger" data-action="qaDelete">Eliminar</button>' : ''}
      <button class="btn primary big" data-action="qaSave">${s.id ? 'Guardar cambios' : 'Guardar'}</button>
    </div>
  </div>`;
}

const rerender = () => { if (s) setSheet(view()); };

function updateAmount() {
  document.getElementById('qa-amt').textContent = fmtAmount(s.amountStr);
  document.getElementById('qa-conv').innerHTML = convLine();
}

function selectIn(el) {
  el.parentElement.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
  el.classList.add('sel');
}

function pressKey(k) {
  let v = s.amountStr;
  if (k === '⌫') v = v.slice(0, -1);
  else if (k === '.') { if (!v.includes('.')) v = (v || '0') + '.'; }
  else {
    if (v.includes('.') && v.split('.')[1].length >= 2) return;
    if (v.replace('.', '').length >= 9) return;
    if (v === '0') v = '';
    v += k;
  }
  s.amountStr = v;
  updateAmount();
}

async function saveTx() {
  const st = s;
  const amt = parseFloat(st.amountStr);
  if (!(amt > 0)) return toast('Escribe un monto');
  if (st.type === 'transfer') {
    if (!st.accountId || !st.toAccountId || st.accountId === st.toAccountId) return toast('Elige dos cuentas distintas');
  } else {
    if (!st.categoryId) return toast('Elige una categoría');
    if (!st.accountId) return toast('Elige una cuenta');
  }
  const isUsd = st.currency === 'USD';
  const r = rateNow();
  const tx = {
    ...st.base,
    type: st.type,
    amount: round2(isUsd ? amt * r : amt),
    accountId: st.accountId,
    toAccountId: st.type === 'transfer' ? st.toAccountId : null,
    categoryId: st.type === 'transfer' ? null : st.categoryId,
    date: st.date,
    note: st.note.trim(),
  };
  if (isUsd) Object.assign(tx, { origAmount: amt, origCurrency: 'USD', rate: r });
  else { delete tx.origAmount; delete tx.origCurrency; delete tx.rate; }
  if (!tx.createdAt) tx.createdAt = new Date().toISOString();
  if (st.recurringId) tx.recurringId = st.recurringId;
  if (st.bacId) tx.bacId = st.bacId;

  closeSheet();
  await save('transactions', tx);
  if (st.onSaved) await st.onSaved(tx);
  if (st.recurringId) {
    const rec = data.recurring.find((x) => x.id === st.recurringId);
    if (rec) await save('recurring', { ...rec, nextDate: advance(rec) });
  }
  if (st.shoppingId) {
    const item = data.shopping.find((x) => x.id === st.shoppingId);
    if (item) await save('shopping', { ...item, done: true, doneAt: today() });
  }
  if (st.type !== 'transfer' && data.settings.lastAccountId !== st.accountId) await setSetting('lastAccountId', st.accountId);
  toast(st.id ? 'Cambios guardados' : 'Guardado ✓');
}

on({
  qaType: ({ t }) => {
    if (s.type === t) return;
    s.type = t;
    s.categoryId = null;
    if (t === 'transfer') transferDefaults();
    rerender();
  },
  qaCat: ({ id }, el) => { s.categoryId = id; selectIn(el); },
  qaAcc: ({ id }, el) => {
    s.accountId = id;
    if (s.type === 'transfer' && s.toAccountId === id) { s.toAccountId = null; transferDefaults(); return rerender(); }
    selectIn(el);
  },
  qaTo: ({ id }, el) => {
    if (id === s.accountId) return toast('Elige una cuenta distinta');
    s.toAccountId = id; selectIn(el);
  },
  qaDate: ({ id }) => { s.date = id; rerender(); },
  qaCurrency: () => { s.currency = s.currency === 'USD' ? 'HNL' : 'USD'; rerender(); },
  qaKey: ({ k }) => pressKey(k),
  qaSave: () => saveTx(),
  qaDelete: async () => {
    if (!confirm('¿Eliminar este movimiento?')) return;
    const id = s.id;
    closeSheet();
    await remove('transactions', id);
    toast('Eliminado');
  },
});

document.addEventListener('input', (e) => { if (s && e.target.id === 'qa-note') s.note = e.target.value; });
document.addEventListener('change', (e) => {
  if (s && e.target.id === 'qa-date' && e.target.value) { s.date = e.target.value; rerender(); }
});

// En la computadora se puede escribir el monto con el teclado y guardar con Enter.
document.addEventListener('keydown', (e) => {
  if (!s || !sheetIsOpen() || e.target.matches('input, select, textarea')) return;
  if (/^[0-9]$/.test(e.key)) pressKey(e.key);
  else if (e.key === '.' || e.key === ',') pressKey('.');
  else if (e.key === 'Backspace') pressKey('⌫');
  else if (e.key === 'Enter') saveTx();
  else return;
  e.preventDefault();
});
