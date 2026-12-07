// Ajustes: tipo de cambio, umbral de gastos hormiga, respaldo y borrado.
import { data, setSetting, exportData, importData, resetAll } from '../store.js';
import { money0 } from '../format.js';
import { today, shortDate } from '../dates.js';
import { on, onForm, toast, esc } from '../ui.js';
import { subHeader } from '../components.js';
import { testConnection, refreshInbox, bacConfigured } from '../bac.js';
import { syncState, syncNow, syncEnabled } from '../sync.js';

function ago(iso) {
  if (!iso) return 'nunca';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return shortDate(iso.slice(0, 10));
}

function syncSection() {
  if (!bacConfigured()) {
    return `<section class="card form"><h2>🔄 Sincronizar teléfono y computadora</h2>
      <p class="muted small">Usa el mismo script de Google. Primero completa la <b>Conexión con BAC</b> de arriba.</p></section>`;
  }
  const on = syncEnabled();
  const status = syncState.running ? 'Sincronizando…'
    : syncState.error ? `<span class="neg">⚠️ ${esc(syncState.error)}</span>`
    : on ? `✓ Última sincronización: ${ago(data.settings.lastSync)}` : 'Apagada en este dispositivo.';
  return `<section class="card form">
    <h2>🔄 Sincronizar teléfono y computadora</h2>
    <button class="row" data-action="toggleSync">
      <span class="row-main"><b>Sincronizar este dispositivo</b>
        <span class="muted small">Tus datos se guardan también en tu hoja de Google y se ven igual en todos tus dispositivos. Sirve además como respaldo automático.</span></span>
      <span class="switch ${on ? 'on' : ''}" aria-hidden="true"></span>
    </button>
    <p class="small muted">${status}</p>
    ${on ? `<button type="button" class="btn" data-action="syncNow" ${syncState.running ? 'disabled' : ''}>Sincronizar ahora</button>` : ''}
  </section>`;
}

export function render() {
  const lb = data.settings.lastBackup;
  return `${subHeader('Ajustes')}
    <form data-form="settings" class="card form">
      <h2>Preferencias</h2>
      <label>Tipo de cambio: lempiras por 1 dólar<input name="usdRate" type="number" step="0.0001" min="1" inputmode="decimal" value="${data.settings.usdRate}"></label>
      <label>Un "gasto hormiga" es menor a (L)<input name="smallExpense" type="number" step="1" min="1" inputmode="decimal" value="${data.settings.smallExpense}"></label>
      <button class="btn primary">Guardar</button>
    </form>

    <section class="card">
      <button class="row" data-action="toggleLaunch">
        <span class="row-icon">⚡</span>
        <span class="row-main"><b>Abrir directo en "registrar"</b>
          <span class="muted small">Al abrir la app desde su ícono, aparece de una vez el teclado para anotar un gasto.</span></span>
        <span class="switch ${data.settings.launchQuickAdd !== false ? 'on' : ''}" aria-hidden="true"></span>
      </button>
    </section>

    <form data-form="bac" class="card form">
      <h2>🏦 Conexión con BAC (Gmail)</h2>
      <p class="muted small">Con esto, cada compra o transferencia que BAC te avisa por correo aparece en <b>Por confirmar</b>.
        Primero instala el script siguiendo <a class="link" href="https://github.com/jcwastaken/mis-finanzas/blob/main/apps-script/README.md" target="_blank" rel="noopener">esta guía</a> (10 minutos, una sola vez).</p>
      <label>URL de la aplicación web del script<input name="bacUrl" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(data.settings.bacUrl || '')}"></label>
      <label>Clave secreta<input name="bacKey" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(data.settings.bacKey || '')}"></label>
      <div class="form-actions">
        ${data.settings.bacUrl ? '<button type="button" class="btn danger" data-action="bacDisconnect">Desconectar</button>' : ''}
        <button class="btn primary">Guardar y probar</button>
      </div>
      ${Object.keys(data.settings.cardMap || {}).length || Object.keys(data.settings.merchantRules || {}).length
        ? `<p class="muted small">La app recuerda ${Object.keys(data.settings.cardMap || {}).length} tarjetas/cuentas y ${Object.keys(data.settings.merchantRules || {}).length} comercios.
            <button type="button" class="link" data-action="bacForget">Olvidar</button></p>` : ''}
    </form>

    ${syncSection()}

    <section class="card form">
      <h2>Respaldo</h2>
      <p class="muted small">${syncEnabled() ? 'Tus datos ya se respaldan en tu hoja de Google al sincronizar. Igual puedes descargar una copia' : 'Por ahora tus datos se guardan solo en este dispositivo. Descarga una copia cada cierto tiempo'}
        (en iPhone: guárdala en <b>Archivos</b> o en iCloud Drive).
        ${lb ? `Último respaldo: <b>${shortDate(lb.slice(0, 10))}</b>.` : 'Aún no has hecho ningún respaldo.'}</p>
      <button class="btn primary" data-action="exportBackup">Descargar respaldo</button>
      <label class="btn file-btn">Restaurar desde un respaldo<input type="file" id="import-file" accept="application/json,.json"></label>
    </section>

    <section class="card form">
      <h2>Instalar en el iPhone</h2>
      <p class="muted small">Abre la app en <b>Safari</b> → botón <b>Compartir</b> (cuadro con flecha) → <b>Agregar a pantalla de inicio</b>.
        Así abre a pantalla completa, como una app normal, y funciona sin internet.</p>
    </section>

    <section class="card form">
      <h2>Zona de peligro</h2>
      <p class="muted small">${data.transactions.length} movimientos guardados.</p>
      <button class="btn danger" data-action="resetAll">Borrar todos mis datos</button>
    </section>`;
}

onForm({
  settings: async (v) => {
    const rate = Number(v.usdRate);
    const small = Number(v.smallExpense);
    if (rate > 0) await setSetting('usdRate', rate);
    if (small > 0) await setSetting('smallExpense', small);
    toast(`Guardado · gastos hormiga < ${money0(small)}`);
  },
  bac: async (v) => {
    const url = v.bacUrl.trim();
    const key = v.bacKey.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return toast('La URL debe empezar con https://script.google.com/');
    if (/\/home\/projects\/|\/edit\b|\/d\/[^/]+\/edit/.test(url)) {
      return alert('Esa es la dirección del EDITOR del script, no la de la aplicación web.\n\n'
        + 'En el editor ve a Implementar → Gestionar implementaciones y copia la "URL de la aplicación web" (termina en /exec).\n\n'
        + 'Si no aparece ninguna, crea una: Implementar → Nueva implementación → Aplicación web, con "Quién tiene acceso: Cualquier persona".');
    }
    if (/\/dev(\?|$)/.test(url)) {
      return alert('Esa es la URL de prueba (/dev). Usa la de la implementación, que termina en /exec: Implementar → Gestionar implementaciones.');
    }
    if (!key) return toast('Pega la clave secreta');
    toast('Probando conexión…');
    try {
      await testConnection(url, key);
    } catch (e) {
      return alert(`No se pudo conectar: ${e.message}`);
    }
    await setSetting('bacUrl', url);
    await setSetting('bacKey', key);
    toast('¡Conectado con BAC! ✓');
    refreshInbox(true);
  },
});

async function exportBackup() {
  const json = JSON.stringify(exportData(), null, 1);
  const name = `mis-finanzas-${today()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  const touch = matchMedia('(pointer: coarse)').matches;
  try {
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Respaldo Mis Finanzas' });
    } else {
      const url = URL.createObjectURL(file);
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    await setSetting('lastBackup', new Date().toISOString());
    toast('Respaldo listo');
  } catch (err) {
    if (err?.name !== 'AbortError') toast('No se pudo crear el respaldo');
  }
}

document.addEventListener('change', async (e) => {
  if (e.target.id !== 'import-file') return;
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  try {
    const obj = JSON.parse(await f.text());
    const n = obj?.transactions?.length ?? 0;
    if (!confirm(`Esto reemplaza TODOS los datos actuales con el respaldo (${n} movimientos). ¿Continuar?`)) return;
    await importData(obj);
    toast('Respaldo restaurado');
  } catch (err) {
    alert(err.message || 'No se pudo leer el archivo.');
  }
});

on({
  exportBackup,
  bacDisconnect: async () => {
    if (!confirm('¿Desconectar las alertas de BAC? El script de Google sigue instalado; puedes volver a conectarlo cuando quieras.')) return;
    await setSetting('bacUrl', '');
    await setSetting('bacKey', '');
    toast('Desconectado');
  },
  bacForget: async () => {
    if (!confirm('¿Olvidar a qué cuenta pertenece cada tarjeta y la categoría de cada comercio?')) return;
    await setSetting('cardMap', {});
    await setSetting('merchantRules', {});
    toast('Listo');
  },
  toggleSync: async () => {
    if (syncEnabled()) {
      if (!confirm('¿Apagar la sincronización en este dispositivo? Tus datos se quedan aquí y en la nube.')) return;
      await setSetting('syncEnabled', false);
      return toast('Sincronización apagada');
    }
    await setSetting('syncEnabled', true);
    await syncNow({ firstTime: true });
    toast(syncState.error ? 'No se pudo sincronizar' : 'Sincronizado ✓');
  },
  syncNow: async () => {
    await syncNow();
    toast(syncState.error ? 'No se pudo sincronizar' : 'Sincronizado ✓');
  },
  toggleLaunch: async () => {
    const next = data.settings.launchQuickAdd === false;
    await setSetting('launchQuickAdd', next);
    toast(next ? 'Abrirá directo en registrar' : 'Abrirá en el inicio');
  },
  resetAll: async () => {
    if (!confirm('¿Borrar TODOS tus datos? Esto no se puede deshacer. Haz un respaldo antes si lo necesitas.')) return;
    if (!confirm('¿Seguro? Se borrarán cuentas, movimientos, pagos fijos y la lista de compras de ESTE dispositivo.'
      + (syncEnabled() ? '\n\nOjo: tienes la sincronización activa. Si la vuelves a activar, tus datos regresarán desde la nube.' : ''))) return;
    await resetAll();
    location.hash = '#/';
    toast('Datos borrados');
  },
});
