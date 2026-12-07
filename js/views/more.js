// Menú "Más".
import { data } from '../store.js';
import { activeAccounts, upcoming } from '../calc.js';

export function render() {
  const pending = data.shopping.filter((i) => !i.done).length;
  const due = upcoming(10).length;
  const item = (href, icon, title, sub) => `<a class="row" href="${href}">
    <span class="row-icon">${icon}</span>
    <span class="row-main"><b>${title}</b><span class="muted small">${sub}</span></span>
    <span class="chev">›</span></a>`;
  return `<header class="top"><h1>Más</h1></header>
    <div class="card list">
      ${item('#/cuentas', '🏦', 'Cuentas', `${activeAccounts().length} cuentas · ajusta saldos y la tarjeta`)}
      ${item('#/pagos', '🔁', 'Pagos fijos y suscripciones', due ? `${due} por pagar pronto` : 'Renta, servicios, Netflix, salario…')}
      ${item('#/compras', '🛍️', 'Cosas por comprar', pending ? `${pending} pendientes` : 'Tu lista de compras y metas')}
      ${item('#/categorias', '🏷️', 'Categorías y presupuestos', 'Cuánto quieres gastar en cada cosa')}
      ${item('#/ajustes', '⚙️', 'Ajustes y respaldo', 'Tipo de cambio, copia de seguridad')}
    </div>`;
}
