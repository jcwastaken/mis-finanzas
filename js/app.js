// Punto de entrada: carga los datos, decide qué pantalla mostrar y conecta los botones globales.
import { data, load, onChange } from './store.js';
import { on, setRenderer, viewState } from './ui.js';
import { shiftMonth, currentMonth } from './dates.js';
import { openQuickAdd } from './views/quickadd.js';
import * as home from './views/home.js';
import * as movements from './views/movements.js';
import * as analysis from './views/analysis.js';
import * as more from './views/more.js';
import * as accounts from './views/accounts.js';
import * as categories from './views/categories.js';
import * as recurring from './views/recurring.js';
import * as shopping from './views/shopping.js';
import * as settings from './views/settings.js';
import * as inboxView from './views/inbox.js';
import { refreshInbox } from './bac.js';
import { initSync } from './sync.js';

const routes = {
  '': home, movimientos: movements, analisis: analysis, mas: more,
  cuentas: accounts, categorias: categories, pagos: recurring, compras: shopping, ajustes: settings,
  bandeja: inboxView,
};
const tabOf = { cuentas: 'mas', categorias: 'mas', pagos: 'mas', compras: 'mas', ajustes: 'mas', bandeja: '' };

const main = document.getElementById('view');
let lastRoute = null;

function render() {
  const route = location.hash.replace(/^#\/?/, '').split('/')[0];
  // Enlace directo para registrar: .../#/nuevo (útil para un atajo del iPhone)
  if (route === 'nuevo') {
    history.replaceState(null, '', '#/');
    render();
    openQuickAdd();
    return;
  }
  const view = routes[route] || home;
  const keepScroll = route === lastRoute;
  const y = window.scrollY;
  main.innerHTML = view.render();
  view.mount?.(main);
  const tab = tabOf[route] ?? (routes[route] ? route : '');
  document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  window.scrollTo(0, keepScroll ? y : 0);
  lastRoute = route;
}

on({
  editTx: ({ id }) => {
    const tx = data.transactions.find((t) => t.id === id);
    if (tx) openQuickAdd({ tx });
  },
  prevMonth: () => { viewState.month = shiftMonth(viewState.month, -1); render(); },
  nextMonth: () => {
    if (viewState.month < currentMonth()) { viewState.month = shiftMonth(viewState.month, 1); render(); }
  },
});

document.getElementById('fab').addEventListener('click', () => openQuickAdd());

async function start() {
  try {
    await load();
  } catch (err) {
    main.innerHTML = `<p class="empty">No se pudo abrir la base de datos de la app.<br>${err?.message || err}</p>`;
    return;
  }
  setRenderer(render);
  onChange(render);
  window.addEventListener('hashchange', render);
  render();

  // Al abrir la app instalada desde su ícono, ir directo a registrar (se puede apagar en Ajustes).
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const atHome = location.hash === '' || location.hash === '#/';
  if (installed && atHome && data.settings.launchQuickAdd !== false) openQuickAdd();

  // Revisar alertas de BAC al abrir y cada vez que la app vuelve a primer plano.
  refreshInbox(true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshInbox(); });
  initSync();

  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

start();
