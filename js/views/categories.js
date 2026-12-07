// Categorías de gastos e ingresos, con presupuesto mensual opcional.
import { data, save, remove } from '../store.js';
import { byCategory } from '../calc.js';
import { money0 } from '../format.js';
import { currentMonth } from '../dates.js';
import { on, onForm, openSheet, closeSheet, esc, toast } from '../ui.js';
import { subHeader, progress } from '../components.js';

export function render() {
  const spent = new Map(byCategory(currentMonth()).map((c) => [c.id, c.total]));
  const list = (type) => data.categories
    .filter((c) => c.type === type && !c.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((c) => {
      const b = Number(c.budget) || 0;
      const s = spent.get(c.id) || 0;
      return `<button class="row" data-action="editCategory" data-id="${c.id}">
        <span class="row-icon">${c.emoji}</span>
        <span class="row-main"><b>${esc(c.name)}</b>
          ${type === 'expense'
            ? (b ? progress(s / b, `${money0(s)} de ${money0(b)} este mes`) : `<span class="muted small">Sin presupuesto · ${money0(s)} este mes</span>`)
            : ''}
        </span><span class="chev">›</span></button>`;
    }).join('');
  return `${subHeader('Categorías')}
    <p class="muted small intro">Ponle un presupuesto mensual a las categorías donde más se te va el dinero. La app te avisa cuando te acercas al límite.</p>
    <h3 class="section-title">Gastos</h3>
    <div class="card list">${list('expense')}</div>
    <button class="btn block" data-action="editCategory" data-type="expense">+ Categoría de gasto</button>
    <h3 class="section-title">Ingresos</h3>
    <div class="card list">${list('income')}</div>
    <button class="btn block" data-action="editCategory" data-type="income">+ Categoría de ingreso</button>`;
}

function openCategory(id, type) {
  const c = data.categories.find((x) => x.id === id) || { type: type || 'expense', name: '', emoji: '🏷️', color: '#3b82f6', budget: 0 };
  const isNew = !c.id;
  openSheet(`<form data-form="category" class="form">
    <div class="form-title"><h2>${isNew ? 'Nueva categoría' : 'Editar categoría'}</h2><button type="button" class="icon-btn" data-action="closeSheet" aria-label="Cerrar">✕</button></div>
    <input type="hidden" name="id" value="${c.id || ''}"><input type="hidden" name="type" value="${c.type}">
    <div class="grid-emoji">
      <label>Ícono<input name="emoji" maxlength="8" value="${esc(c.emoji)}" class="emoji-input"></label>
      <label>Nombre<input name="name" required maxlength="30" value="${esc(c.name)}"></label>
    </div>
    <label>Color<input name="color" type="color" value="${c.color}"></label>
    ${c.type === 'expense' ? `<label>Presupuesto mensual (L, 0 = sin límite)<input name="budget" type="number" min="0" step="1" inputmode="decimal" value="${Number(c.budget) || ''}" placeholder="0"></label>` : ''}
    <div class="form-actions">
      ${isNew ? '' : `<button type="button" class="btn danger" data-action="deleteCategory" data-id="${c.id}">Eliminar</button>`}
      <button class="btn primary">Guardar</button>
    </div>
  </form>`);
}

onForm({
  category: async (v) => {
    const existing = data.categories.find((x) => x.id === v.id);
    const c = existing ? { ...existing } : { type: v.type, order: data.categories.length };
    c.name = v.name.trim();
    c.emoji = v.emoji.trim() || '🏷️';
    c.color = v.color;
    if (c.type === 'expense') c.budget = Number(v.budget) || 0;
    closeSheet();
    await save('categories', c);
    toast('Categoría guardada');
  },
});

on({
  editCategory: ({ id, type }) => openCategory(id, type),
  deleteCategory: async ({ id }) => {
    const used = data.transactions.some((t) => t.categoryId === id) || data.recurring.some((r) => r.categoryId === id);
    if (used) {
      if (!confirm('Esta categoría ya tiene movimientos. Se ocultará de la lista pero el historial se conserva. ¿Continuar?')) return;
      const c = data.categories.find((x) => x.id === id);
      closeSheet();
      await save('categories', { ...c, archived: true });
    } else {
      if (!confirm('¿Eliminar esta categoría?')) return;
      closeSheet();
      await remove('categories', id);
    }
    toast('Listo');
  },
});
