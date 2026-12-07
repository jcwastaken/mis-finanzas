// Utilidades de interfaz: acciones por clic, formularios, hoja inferior (sheet) y avisos.
import { currentMonth } from './dates.js';

// Estado compartido entre pantallas (mes seleccionado, búsqueda).
export const viewState = { month: currentMonth(), search: '' };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Cualquier elemento con data-action="nombre" ejecuta actions[nombre](dataset, elemento).
export const actions = {};
export const on = (map) => Object.assign(actions, map);

// Cualquier <form data-form="nombre"> ejecuta forms[nombre](valores, form) al enviarse.
export const forms = {};
export const onForm = (map) => Object.assign(forms, map);

let renderer = () => {};
export const setRenderer = (fn) => { renderer = fn; };
export const refresh = () => renderer();

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  e.preventDefault();
  fn(el.dataset, el, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  const fn = forms[form.dataset.form];
  if (!fn) return;
  e.preventDefault();
  fn(Object.fromEntries(new FormData(form)), form);
});

// ---------- Hoja inferior ----------
const sheetRoot = () => document.getElementById('sheet-root');
let onCloseCb = null;

export function openSheet(html, { onClose } = {}) {
  if (onCloseCb) { const cb = onCloseCb; onCloseCb = null; cb(); }
  const root = sheetRoot();
  root.innerHTML = `<div class="backdrop" data-action="closeSheet"></div>
    <div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div><div class="sheet-body">${html}</div></div>`;
  root.classList.add('open');
  document.body.classList.add('no-scroll');
  onCloseCb = onClose || null;
  return root.querySelector('.sheet-body');
}

export function setSheet(html) {
  const body = sheetRoot().querySelector('.sheet-body');
  if (body) body.innerHTML = html;
  return body;
}

export function closeSheet() {
  const root = sheetRoot();
  root.classList.remove('open');
  root.innerHTML = '';
  document.body.classList.remove('no-scroll');
  if (onCloseCb) { const cb = onCloseCb; onCloseCb = null; cb(); }
}

export const sheetIsOpen = () => sheetRoot().classList.contains('open');

on({ closeSheet });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetIsOpen()) closeSheet(); });

// ---------- Aviso breve ----------
let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
