// Pagos fijos y suscripciones (y también ingresos fijos como el salario).
import { data, save, remove } from '../store.js';
import { activeAccounts, catById, monthlyEquivalent, advance, FREQ_LABEL, NO_CAT } from '../calc.js';
import { money, money0, usd } from '../format.js';
import { today, dayLabel } from '../dates.js';
import { on, onForm, openSheet, closeSheet, esc, toast } from '../ui.js';
import { subHeader } from '../components.js';
import { openQuickAdd } from './quickadd.js';

export function render() {
  const list = [...data.recurring].sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const out = list.filter((r) => r.type !== 'income' && r.active !== false).reduce((s, r) => s + monthlyEquivalent(r), 0);
  const inc = list.filter((r) => r.type === 'income' && r.active !== false).reduce((s, r) => s + monthlyEquivalent(r), 0);
  const t = today();
  return `${subHeader('Pagos fijos')}
    <section class="card">
      <div class="stats3 two">
        <div><div class="eyebrow">Pagos al mes</div><div class="stat exp">${money0(out)}</div></div>
        <div><div class="eyebrow">Ingresos fijos</div><div class="stat inc">${money0(inc)}</div></div>
      </div>
    </section>
    ${list.length ? `<div class="card list">${list.map((r) => {
      const cat = catById(r.categoryId) || NO_CAT;
      const late = r.nextDate < t;
      return `<div class="row">
        <button class="row-tap" data-action="editRecurring" data-id="${r.id}">
          <span class="row-icon">${cat.emoji}</span>
          <span class="row-main"><b>${esc(r.name)}</b>
            <span class="muted small ${late ? 'neg' : ''}">${FREQ_LABEL[r.frequency]} · ${late ? 'vencido ' : 'próximo '}${dayLabel(r.nextDate).toLowerCase()}</span></span>
          <span class="${r.type === 'income' ? 'inc' : ''}">${r.currency === 'USD' ? usd(r.amount) : money(r.amount)}</span>
        </button>
        <button class="btn small primary" data-action="payRecurring" data-id="${r.id}">${r.type === 'income' ? 'Recibí' : 'Pagué'}</button>
      </div>`;
    }).join('')}</div>` : '<p class="empty">Agrega lo que pagas todos los meses: renta, luz, agua, internet, teléfono, Netflix, gimnasio… y también tu salario.</p>'}
    <button class="btn block" data-action="editRecurring">+ Nuevo pago fijo</button>`;
}

function categoryOptions(type, selected) {
  return data.categories.filter((c) => c.type === type && !c.archived)
    .map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${c.emoji} ${esc(c.name)}</option>`).join('');
}

function openRecurring(id) {
  const accs = activeAccounts();
  const r = data.recurring.find((x) => x.id === id) || {
    type: 'expense', name: '', amount: '', currency: 'HNL', frequency: 'monthly', nextDate: today(),
    accountId: (accs.find((a) => a.type === 'debit') || accs[0])?.id, categoryId: null,
  };
  const isNew = !r.id;
  openSheet(`<form data-form="recurring" class="form">
    <div class="form-title"><h2>${isNew ? 'Nuevo pago fijo' : 'Editar pago fijo'}</h2><button type="button" class="icon-btn" data-action="closeSheet" aria-label="Cerrar">✕</button></div>
    <input type="hidden" name="id" value="${r.id || ''}">
    <label>¿Es un pago o un ingreso?<select name="type">
      <option value="expense" ${r.type !== 'income' ? 'selected' : ''}>Pago / gasto</option>
      <option value="income" ${r.type === 'income' ? 'selected' : ''}>Ingreso (salario, renta que cobras…)</option></select></label>
    <label>Nombre<input name="name" required maxlength="40" value="${esc(r.name)}" placeholder="Ej. Netflix, Luz, Salario"></label>
    <div class="grid2">
      <label>Monto<input name="amount" type="number" step="0.01" min="0" required inputmode="decimal" value="${r.amount}"></label>
      <label>Moneda<select name="currency"><option value="HNL">Lempiras</option><option value="USD" ${r.currency === 'USD' ? 'selected' : ''}>Dólares</option></select></label>
    </div>
    <label>Categoría<select name="categoryId">${categoryOptions(r.type, r.categoryId)}</select></label>
    <label>Cuenta<select name="accountId">${accs.map((a) => `<option value="${a.id}" ${a.id === r.accountId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
    <div class="grid2">
      <label>Frecuencia<select name="frequency">${Object.entries(FREQ_LABEL).map(([k, l]) => `<option value="${k}" ${k === r.frequency ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Próxima fecha<input name="nextDate" type="date" required value="${r.nextDate}"></label>
    </div>
    <p class="hint">Si el monto cambia cada mes (luz, agua), pon un aproximado: al tocar <b>Pagué</b> podrás escribir el monto real.</p>
    <div class="form-actions">
      ${isNew ? '' : `<button type="button" class="btn danger" data-action="deleteRecurring" data-id="${r.id}">Eliminar</button>
        <button type="button" class="btn" data-action="skipRecurring" data-id="${r.id}">Saltar este</button>`}
      <button class="btn primary">Guardar</button>
    </div>
  </form>`);
  const form = document.querySelector('form[data-form="recurring"]');
  const typeSel = form.elements.namedItem('type');
  typeSel.addEventListener('change', () => { form.elements.namedItem('categoryId').innerHTML = categoryOptions(typeSel.value, null); });
}

onForm({
  recurring: async (v) => {
    const existing = data.recurring.find((x) => x.id === v.id);
    const amount = Number(v.amount);
    if (!(amount > 0)) return toast('Escribe un monto');
    const r = {
      ...(existing || {}),
      type: v.type, name: v.name.trim(), amount, currency: v.currency,
      categoryId: v.categoryId, accountId: v.accountId, frequency: v.frequency,
      nextDate: v.nextDate, day: Number(v.nextDate.slice(8, 10)), active: true,
    };
    closeSheet();
    await save('recurring', r);
    toast('Pago fijo guardado');
  },
});

on({
  editRecurring: ({ id }) => openRecurring(id),
  payRecurring: ({ id }) => {
    const r = data.recurring.find((x) => x.id === id);
    if (!r) return;
    openQuickAdd({
      type: r.type === 'income' ? 'income' : 'expense',
      amount: r.amount, currency: r.currency, categoryId: r.categoryId, accountId: r.accountId,
      note: r.name, recurringId: r.id,
    });
  },
  skipRecurring: async ({ id }) => {
    const r = data.recurring.find((x) => x.id === id);
    closeSheet();
    await save('recurring', { ...r, nextDate: advance(r) });
    toast('Saltado al siguiente');
  },
  deleteRecurring: async ({ id }) => {
    if (!confirm('¿Eliminar este pago fijo? Los pagos ya registrados se conservan.')) return;
    closeSheet();
    await remove('recurring', id);
    toast('Eliminado');
  },
});
