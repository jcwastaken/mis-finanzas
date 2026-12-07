// Cuentas: efectivo, débito, tarjeta de crédito, ahorros.
import { data, save, remove } from '../store.js';
import { activeAccounts, balance } from '../calc.js';
import { money, round2 } from '../format.js';
import { on, onForm, openSheet, closeSheet, esc, toast } from '../ui.js';
import { subHeader } from '../components.js';

const TYPES = { cash: ['💵', 'Efectivo'], debit: ['🏦', 'Cuenta / débito'], credit: ['💳', 'Tarjeta de crédito'], savings: ['🐷', 'Ahorros'] };

export function render() {
  const accs = activeAccounts();
  return `${subHeader('Cuentas')}
    <p class="muted small intro">Toca una cuenta para editarla. Si el saldo de la app no cuadra con tu banco o tu billetera, escribe el saldo real y se ajusta.</p>
    <div class="card list">${accs.map((a) => {
      const b = balance(a);
      const shown = a.type === 'credit' ? (b < -0.004 ? `Debes ${money(-b)}` : money(b)) : money(b);
      return `<button class="row" data-action="editAccount" data-id="${a.id}">
        <span class="row-icon">${TYPES[a.type]?.[0] ?? '🏦'}</span>
        <span class="row-main"><b>${esc(a.name)}</b><span class="muted small">${TYPES[a.type]?.[1] ?? ''}</span></span>
        <span class="${b < -0.004 ? 'neg' : ''}">${shown}</span></button>`;
    }).join('')}</div>
    <button class="btn block" data-action="editAccount">+ Nueva cuenta</button>`;
}

function openAccount(id) {
  const a = data.accounts.find((x) => x.id === id) || { type: 'debit', name: '', statementDay: 18, dueDay: 9, payBeforeDays: 1 };
  const isNew = !a.id;
  const bal = isNew ? 0 : balance(a);
  const shown = round2(a.type === 'credit' ? Math.max(0, -bal) : bal);
  openSheet(`<form data-form="account" data-type="${a.type}" class="form">
    <div class="form-title"><h2>${isNew ? 'Nueva cuenta' : 'Editar cuenta'}</h2><button type="button" class="icon-btn" data-action="closeSheet" aria-label="Cerrar">✕</button></div>
    <input type="hidden" name="id" value="${a.id || ''}">
    <label>Nombre<input name="name" required maxlength="40" value="${esc(a.name)}" placeholder="Ej. BAC débito"></label>
    <label>Tipo<select name="type">${Object.entries(TYPES).map(([k, [icon, label]]) =>
      `<option value="${k}" ${k === a.type ? 'selected' : ''}>${icon} ${label}</option>`).join('')}</select></label>
    <label><span class="not-credit">Saldo actual (L)</span><span class="credit-only">Deuda actual (L)</span>
      <input name="current" type="number" step="0.01" inputmode="decimal" value="${shown}"></label>
    <div class="credit-only grid2">
      <label>Límite (US$)<input name="limitUSD" type="number" step="1" min="0" inputmode="decimal" value="${a.limitUSD ?? ''}"></label>
      <label>Día de corte<input name="statementDay" type="number" min="1" max="31" inputmode="numeric" value="${a.statementDay ?? 18}"></label>
      <label>Día límite de pago<input name="dueDay" type="number" min="1" max="31" inputmode="numeric" value="${a.dueDay ?? 9}"></label>
      <label>Pagar días antes del corte<input name="payBeforeDays" type="number" min="0" max="15" inputmode="numeric" value="${a.payBeforeDays ?? 1}"></label>
    </div>
    <p class="hint credit-only">Para registrar que pagaste la tarjeta usa <b>+ → Transferir</b>, desde tu débito hacia la tarjeta.</p>
    <div class="form-actions">
      ${isNew ? '' : `<button type="button" class="btn danger" data-action="deleteAccount" data-id="${a.id}">Eliminar</button>`}
      <button class="btn primary">Guardar</button>
    </div>
  </form>`);
  const form = document.querySelector('form[data-form="account"]');
  const typeSel = form.elements.namedItem('type');
  typeSel.addEventListener('change', () => { form.dataset.type = typeSel.value; });
}

const num = (v) => Number(v) || 0;
const int = (v, d) => Math.min(31, Math.max(1, parseInt(v, 10) || d));

onForm({
  account: async (v) => {
    const existing = data.accounts.find((x) => x.id === v.id);
    const a = existing ? { ...existing } : { order: data.accounts.length };
    a.name = v.name.trim();
    a.type = v.type;
    if (a.type === 'credit') {
      a.limitUSD = num(v.limitUSD);
      a.statementDay = int(v.statementDay, 18);
      a.dueDay = int(v.dueDay, 9);
      a.payBeforeDays = Math.max(0, parseInt(v.payBeforeDays, 10) || 0);
    }
    const desired = a.type === 'credit' ? -num(v.current) : num(v.current);
    const txEffect = existing ? balance(existing) - (Number(existing.initialBalance) || 0) : 0;
    a.initialBalance = round2(desired - txEffect);
    closeSheet();
    await save('accounts', a);
    toast('Cuenta guardada');
  },
});

on({
  editAccount: ({ id }) => openAccount(id),
  deleteAccount: async ({ id }) => {
    const used = data.transactions.some((t) => t.accountId === id || t.toAccountId === id);
    if (used) {
      if (!confirm('Esta cuenta tiene movimientos. Se ocultará pero sus movimientos se conservan. ¿Continuar?')) return;
      const a = data.accounts.find((x) => x.id === id);
      closeSheet();
      await save('accounts', { ...a, archived: true });
    } else {
      if (!confirm('¿Eliminar esta cuenta?')) return;
      closeSheet();
      await remove('accounts', id);
    }
    toast('Listo');
  },
});
