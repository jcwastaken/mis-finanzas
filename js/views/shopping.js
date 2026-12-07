// Lista de cosas por comprar o pagar (no recurrentes).
import { data, save, remove } from '../store.js';
import { money0 } from '../format.js';
import { on, onForm, esc, toast } from '../ui.js';
import { subHeader } from '../components.js';
import { openQuickAdd } from './quickadd.js';

const PRIO = { 3: 'Urgente', 2: 'Pronto', 1: 'Cuando se pueda' };

export function render() {
  const pending = data.shopping.filter((i) => !i.done)
    .sort((a, b) => (b.priority || 1) - (a.priority || 1) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const done = data.shopping.filter((i) => i.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const total = pending.reduce((s, i) => s + (Number(i.cost) || 0), 0);
  return `${subHeader('Por comprar')}
    <form data-form="shopAdd" class="inline-form card">
      <input name="name" required maxlength="50" placeholder="¿Qué necesitas comprar o pagar?" autocomplete="off">
      <input name="cost" type="number" min="0" step="0.01" inputmode="decimal" placeholder="L costo">
      <button class="btn primary" aria-label="Agregar">+</button>
    </form>
    ${pending.length ? `<p class="muted small intro">Necesitas aprox. <b>${money0(total)}</b> para todo. Toca el punto de color para cambiar la prioridad.</p>
      <div class="card list">${pending.map((i) => `<div class="row">
        <button class="prio p${i.priority || 1}" data-action="shopPrio" data-id="${i.id}" aria-label="Prioridad: ${PRIO[i.priority || 1]}"></button>
        <span class="row-main"><b>${esc(i.name)}</b><span class="muted small">${PRIO[i.priority || 1]}${i.cost ? ' · ' + money0(i.cost) : ''}</span></span>
        <button class="btn small primary" data-action="shopBuy" data-id="${i.id}">Comprado</button>
        <button class="icon-btn" data-action="shopDel" data-id="${i.id}" aria-label="Eliminar">🗑</button>
      </div>`).join('')}</div>`
    : '<p class="empty">Tu lista está vacía. Anota aquí lo que tienes que comprar para planificarlo antes de gastarlo.</p>'}
    ${done.length ? `<div class="card-head"><h3 class="section-title">Comprados</h3><button class="link" data-action="shopClear">Limpiar</button></div>
      <div class="card list">${done.slice(0, 20).map((i) => `<div class="row done"><span class="row-icon">✓</span>
        <span class="row-main"><b>${esc(i.name)}</b></span><button class="icon-btn" data-action="shopDel" data-id="${i.id}" aria-label="Eliminar">🗑</button></div>`).join('')}</div>` : ''}`;
}

onForm({
  shopAdd: async (v, form) => {
    const name = v.name.trim();
    if (!name) return;
    await save('shopping', { name, cost: Number(v.cost) || 0, priority: 2, done: false, createdAt: new Date().toISOString() });
    form.reset();
    document.querySelector('form[data-form="shopAdd"] input[name="name"]')?.focus();
  },
});

on({
  shopPrio: async ({ id }) => {
    const i = data.shopping.find((x) => x.id === id);
    await save('shopping', { ...i, priority: ((i.priority || 1) % 3) + 1 });
  },
  shopBuy: ({ id }) => {
    const i = data.shopping.find((x) => x.id === id);
    openQuickAdd({ amount: i.cost || '', note: i.name, shoppingId: i.id });
    toast('Registra cuánto costó');
  },
  shopDel: async ({ id }) => { await remove('shopping', id); },
  shopClear: async () => {
    for (const i of data.shopping.filter((x) => x.done)) await remove('shopping', i.id);
  },
});
