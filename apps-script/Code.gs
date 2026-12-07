/**
 * Mis Finanzas · lector de alertas de BAC Credomatic Honduras
 *
 * Qué hace:
 *  - Lee (SOLO LECTURA) los correos de alerta de BAC que llegan a tu Gmail.
 *  - Saca monto, moneda, comercio, tarjeta y fecha, y los guarda en una hoja de Google en tu Drive.
 *  - La app Mis Finanzas los consulta con tu clave secreta y te los muestra en "Por confirmar".
 *
 * Nada sale de tu cuenta de Google: el script corre como tú y solo la app con tu clave puede leer los datos.
 * Instrucciones de instalación: apps-script/README.md
 */

const REMITENTES = ['notificacion_hn@baccredomatic.com', 'alerta@baccredomatic.com'];
const HOJA = 'Pendientes';
const COLS = ['id', 'recibido', 'tipo', 'digitos', 'descripcion', 'moneda', 'monto', 'fecha', 'hora', 'estado', 'asunto', 'actualizado'];
const ZONA = 'America/Tegucigalpa';

// ===================== Instalación =====================

/** Ejecuta esta función UNA vez después de pegar el código. */
function configurar() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('HOJA_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Mis Finanzas · movimientos BAC');
    props.setProperty('HOJA_ID', ss.getId());
  }
  let sh = ss.getSheetByName(HOJA);
  if (!sh) { sh = ss.getSheets()[0]; sh.setName(HOJA); }
  if (sh.getLastRow() === 0) { sh.appendRow(COLS); sh.setFrozenRows(1); }

  if (!props.getProperty('CLAVE')) props.setProperty('CLAVE', Utilities.getUuid().replace(/-/g, ''));
  // Solo se leen correos que lleguen DESPUÉS de instalar, para no duplicar lo que ya está en tus saldos.
  if (!props.getProperty('DESDE')) props.setProperty('DESDE', String(Date.now()));

  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'procesarCorreos')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('procesarCorreos').timeBased().everyHours(1).create();

  Logger.log('✅ Listo.');
  Logger.log('🔑 Tu CLAVE secreta (cópiala en la app, en Ajustes → Conexión con BAC): ' + props.getProperty('CLAVE'));
  Logger.log('📄 Hoja de datos: ' + ss.getUrl());
  Logger.log('Desde ahora se leerán las alertas de BAC que lleguen nuevas.');
}

/**
 * Opcional: trae también las alertas desde el 1 de diciembre de 2026 a "Por confirmar".
 * Ejecútala una vez. No repite las que ya estén en la hoja.
 * Después, en la app, vuelve a escribir tus saldos reales en Más → Cuentas para que todo cuadre.
 */
function importarDesdeDiciembre() {
  importarDesde('2026-12-01');
}

/** Igual que la anterior, pero con cualquier fecha 'AAAA-MM-DD' (para usarla desde otra función). */
function importarDesde(fecha) {
  const p = String(fecha).split('-').map(Number);
  const desde = new Date(p[0], p[1] - 1, p[2]).getTime();
  const n = procesarCorreos({ consulta: 'after:' + p[0] + '/' + pad2(p[1]) + '/' + pad2(p[2]), desde: desde, maximo: 500 });
  Logger.log('📥 Importados ' + n + ' movimientos desde ' + fecha + '. Ábrelos en la app, en "Por confirmar".');
}

/** Opcional: muestra cómo se leen tus últimos correos de BAC, sin guardar nada. */
function probarLectura() {
  const hilos = GmailApp.search('from:(' + REMITENTES.join(' OR ') + ') newer_than:30d', 0, 10);
  hilos.forEach((h) => h.getMessages().forEach((m) => {
    Logger.log(m.getSubject() + ' → ' + JSON.stringify(interpretar(m.getSubject(), remitente(m.getFrom()), texto(m), m.getDate())));
  }));
}

// ===================== Lectura de correos =====================

function procesarCorreos(opciones) {
  const o = (opciones && typeof opciones === 'object' && opciones.consulta) ? opciones : {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 0;
  try {
    const desde = o.desde !== undefined ? o.desde : Number(PropertiesService.getScriptProperties().getProperty('DESDE') || 0);
    const sh = hoja();
    const n = sh.getLastRow();
    const existentes = new Set(n > 1 ? sh.getRange(2, 1, n - 1, 1).getDisplayValues().map((r) => String(r[0])) : []);
    const hilos = GmailApp.search('from:(' + REMITENTES.join(' OR ') + ') ' + (o.consulta || 'newer_than:7d'), 0, o.maximo || 100);
    const filas = [];
    const ahora = new Date().toISOString();
    hilos.forEach((h) => h.getMessages().forEach((m) => {
      const id = m.getId();
      if (existentes.has(id) || m.getDate().getTime() < desde) return;
      const de = remitente(m.getFrom());
      if (REMITENTES.indexOf(de) < 0) return;
      const d = interpretar(m.getSubject(), de, texto(m), m.getDate());
      existentes.add(id);
      if (!d) return;
      const t = (v) => (v === undefined || v === null || v === '' ? '' : "'" + v); // guardar como texto
      filas.push([t(id), t(m.getDate().toISOString()), d.tipo, t(d.digitos), d.descripcion || '', d.moneda || '',
        d.monto || '', t(d.fecha), t(d.hora), d.estado || 'pendiente', m.getSubject(), t(ahora)]);
    }));
    if (filas.length) sh.getRange(sh.getLastRow() + 1, 1, filas.length, COLS.length).setValues(filas);
    return filas.length;
  } finally {
    lock.releaseLock();
  }
}

function hoja() {
  const id = PropertiesService.getScriptProperties().getProperty('HOJA_ID');
  if (!id) throw new Error('Falta ejecutar configurar()');
  return SpreadsheetApp.openById(id).getSheetByName(HOJA);
}

const remitente = (from) => {
  const m = String(from || '').match(/<([^>]+)>/);
  return (m ? m[1] : String(from || '')).trim().toLowerCase();
};

function texto(m) {
  let t = m.getPlainBody();
  if (!t || t.length < 40) {
    t = m.getBody().replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  }
  return aplanar(t);
}

// ===================== Interpretación (funciones puras, se pueden probar sin Google) =====================

const aplanar = (t) => String(t).replace(/[|\t *]+/g, ' ').replace(/\s+/g, ' ').trim();
const numero = (s) => Number(String(s).replace(/,/g, ''));
const pad2 = (n) => String(n).padStart(2, '0');
const moneda = (s) => (/^(USD|\$)$/i.test(s) ? 'USD' : 'HNL');

function fechaDe(d) {
  return Utilities.formatDate(d, ZONA, 'yyyy-MM-dd');
}

/**
 * Devuelve { tipo, digitos, descripcion, moneda, monto, fecha, hora, estado } o null si el correo no es un movimiento.
 * tipo: compra | transferencia | deposito | retiro | otro
 */
function interpretar(asunto, de, t, fechaCorreo) {
  asunto = asunto || '';
  if (de === 'notificacion_hn@baccredomatic.com') return compraTarjeta(t, fechaCorreo);
  if (/retiro sin tarjeta retirado/i.test(asunto)) return retiro(t, fechaCorreo);
  if (/creaci[oó]n de retiro/i.test(asunto)) return null; // solo crea el código; el dinero sale cuando se retira
  if (/movimiento monetario/i.test(asunto)) return transferencia(t, fechaCorreo);
  const monto = t.match(/([\d.,]+)\s*(LPS|USD)\b/i);
  if (!monto) return null;
  return { tipo: 'otro', descripcion: asunto, moneda: moneda(monto[2]), monto: numero(monto[1]), fecha: fechaCorreo ? fechaDe(fechaCorreo) : '' };
}

function compraTarjeta(t, fechaCorreo) {
  const tarjeta = t.match(/(MASTERCARD|VISA|AMEX|AMERICAN EXPRESS)\s+(\d{4})/i);
  const mov = t.match(/Comercio\s+Monto\s+(.+?)\s+(USD|LPS|L|\$)\.?\s?([\d][\d.,]*)\s+Horario\s+(\d{4})\/(\d{1,2})\/(\d{1,2})-(\d{1,2}):(\d{2})/i);
  const digitos = tarjeta ? tarjeta[2] : '';
  if (!mov) {
    return { tipo: 'otro', digitos, descripcion: 'Compra con tarjeta (no se pudo leer el detalle)', fecha: fechaCorreo ? fechaDe(fechaCorreo) : '' };
  }
  const rechazada = /rechazad|declinad|denegad/i.test(t);
  return {
    tipo: 'compra',
    digitos,
    descripcion: mov[1].trim(),
    moneda: moneda(mov[2]),
    monto: numero(mov[3]),
    fecha: mov[4] + '-' + pad2(mov[5]) + '-' + pad2(mov[6]),
    hora: pad2(mov[7]) + ':' + mov[8],
    estado: rechazada ? 'descartado' : 'pendiente',
  };
}

function transferencia(t, fechaCorreo) {
  const a = t.match(/cuenta en (LPS|USD)\W*n[uú]mero\W*(\d{4})\W*por un monto de\s*([\d.,]+)/i);
  const f = t.match(/Fecha\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+a las\s+(\d{1,2}):(\d{1,2})/i);
  const alt = a ? null : t.match(/por\s+(LPS|USD)\s*([\d.,]+)/i);
  if (!a && !alt) return { tipo: 'otro', descripcion: 'Movimiento en cuenta (no se pudo leer)', fecha: fechaCorreo ? fechaDe(fechaCorreo) : '' };
  const recibido = /recibid|acreditad|dep[oó]sito/i.test(t) && !/monto enviado/i.test(t);
  return {
    tipo: recibido ? 'deposito' : 'transferencia',
    digitos: a ? a[2] : '',
    descripcion: recibido ? 'Dinero recibido en tu cuenta' : 'Transferencia enviada',
    moneda: moneda(a ? a[1] : alt[1]),
    monto: numero(a ? a[3] : alt[2]),
    fecha: f ? f[3] + '-' + pad2(f[2]) + '-' + pad2(f[1]) : (fechaCorreo ? fechaDe(fechaCorreo) : ''),
    hora: f ? pad2(f[4]) + ':' + pad2(f[5]) : '',
  };
}

function retiro(t, fechaCorreo) {
  const a = t.match(/Monto:\s*([\d.,]+)\s*(LPS|USD)/i);
  const f = t.match(/retir[oó] el dinero:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/i);
  const lugar = t.match(/Lugar donde se retir[oó] el dinero:\s*(.+?)\s+Muchas gracias/i);
  if (!a) return { tipo: 'otro', descripcion: 'Retiro sin tarjeta (no se pudo leer)', fecha: fechaCorreo ? fechaDe(fechaCorreo) : '' };
  return {
    tipo: 'retiro',
    digitos: '',
    descripcion: 'Retiro en cajero' + (lugar ? ' · ' + lugar[1].trim() : ''),
    moneda: moneda(a[2]),
    monto: numero(a[1]),
    fecha: f ? f[3] + '-' + pad2(f[2]) + '-' + pad2(f[1]) : (fechaCorreo ? fechaDe(fechaCorreo) : ''),
    hora: f ? pad2(f[4]) + ':' + f[5] : '',
  };
}

// ===================== Sincronización entre dispositivos =====================
// Cada registro de la app (movimiento, cuenta, categoría…) se guarda como una fila en la hoja "Datos".
// Gana la versión más reciente (updatedAt). "rev" es un contador del servidor para saber qué es nuevo.

const VERSION = 2;
const HOJA_DATOS = 'Datos';
const COLS_DATOS = ['store', 'id', 'updatedAt', 'deleted', 'rev', 'json'];

function hojaDatos() {
  const id = PropertiesService.getScriptProperties().getProperty('HOJA_ID');
  if (!id) throw new Error('Falta ejecutar configurar()');
  const ss = SpreadsheetApp.openById(id);
  let sh = ss.getSheetByName(HOJA_DATOS);
  if (!sh) {
    sh = ss.insertSheet(HOJA_DATOS);
    sh.getRange('A:F').setNumberFormat('@'); // todo como texto, para que Sheets no convierta fechas
    sh.getRange(1, 1, 1, COLS_DATOS.length).setValues([COLS_DATOS]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function infoDatos() {
  const sh = hojaDatos();
  const n = sh.getLastRow();
  if (n < 2) return { count: 0, transactions: 0 };
  const filas = sh.getRange(2, 1, n - 1, 4).getValues();
  const vivos = filas.filter((r) => String(r[3]) !== '1');
  return { count: vivos.length, transactions: vivos.filter((r) => r[0] === 'transactions').length };
}

/** b = { since: número, changes: [{ store, id, updatedAt, deleted, data }] } */
function sincronizar(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    const sh = hojaDatos();
    const n = sh.getLastRow();
    const filas = n > 1 ? sh.getRange(2, 1, n - 1, COLS_DATOS.length).getValues().map((r) => r.map(String)) : [];
    const idx = new Map(filas.map((r, i) => [r[0] + ':' + r[1], i]));
    const rev = Math.max(Date.now(), Number(props.getProperty('REV') || 0) + 1);
    const nuevas = [];
    let cambiadas = false;

    (b.changes || []).forEach((c) => {
      if (!c || !c.store || !c.id) return;
      const k = c.store + ':' + c.id;
      const fila = [String(c.store), String(c.id), String(c.updatedAt || ''), c.deleted ? '1' : '0', String(rev), c.deleted ? '' : JSON.stringify(c.data)];
      if (idx.has(k)) {
        const i = idx.get(k);
        if (i >= filas.length) { // ya venía en este mismo envío
          const j = i - filas.length;
          if (nuevas[j][2] < fila[2]) nuevas[j] = fila;
        } else if (filas[i][2] < fila[2]) {
          filas[i] = fila;
          cambiadas = true;
        }
      } else {
        idx.set(k, filas.length + nuevas.length);
        nuevas.push(fila);
      }
    });

    if (cambiadas) sh.getRange(2, 1, filas.length, COLS_DATOS.length).setValues(filas);
    if (nuevas.length) sh.getRange(sh.getLastRow() + 1, 1, nuevas.length, COLS_DATOS.length).setValues(nuevas);
    props.setProperty('REV', String(rev));

    const since = Number(b.since || 0);
    const records = filas.concat(nuevas)
      .filter((r) => Number(r[4]) > since)
      .map((r) => ({ store: r[0], id: r[1], updatedAt: r[2], deleted: r[3] === '1', data: r[5] ? JSON.parse(r[5]) : null }));
    return { rev: rev, records: records };
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'Solicitud inválida' }); }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CLAVE')) return json({ ok: false, error: 'Falta ejecutar configurar() en el script' });
  if (b.key !== props.getProperty('CLAVE')) return json({ ok: false, error: 'clave' });
  try {
    if (b.action === 'sync') return json(Object.assign({ ok: true }, sincronizar(b)));
    return json({ ok: false, error: 'Acción desconocida' });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

// ===================== API para la app =====================

function doGet(e) {
  const p = (e && e.parameter) || {};
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CLAVE')) return json({ ok: false, error: 'Falta ejecutar configurar() en el script' });
  if (p.key !== props.getProperty('CLAVE')) return json({ ok: false, error: 'clave' });
  try {
    const action = p.action || 'pending';
    if (action === 'ping') return json({ ok: true, version: VERSION });
    if (action === 'syncInfo') return json(Object.assign({ ok: true, version: VERSION }, infoDatos()));
    if (action === 'pending') {
      procesarCorreos();
      return json({ ok: true, items: pendientes() });
    }
    if (action === 'mark') {
      const status = p.status === 'descartado' ? 'descartado' : 'confirmado';
      const n = marcar(String(p.ids || '').split(',').filter(String), status);
      return json({ ok: true, marked: n });
    }
    return json({ ok: false, error: 'Acción desconocida' });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function pendientes() {
  const sh = hoja();
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, COLS.length).getDisplayValues()
    .map((r) => Object.fromEntries(COLS.map((c, i) => [c, r[i]])))
    .filter((o) => o.estado === 'pendiente')
    .map((o) => Object.assign(o, { monto: numero(o.monto) }));
}

function marcar(ids, status) {
  if (!ids.length) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = hoja();
    const n = sh.getLastRow();
    if (n < 2) return 0;
    const col = sh.getRange(2, 1, n - 1, 1).getDisplayValues().map((r) => r[0]);
    const quiero = new Set(ids);
    const ahora = "'" + new Date().toISOString();
    let c = 0;
    col.forEach((id, i) => {
      if (quiero.has(id)) {
        sh.getRange(i + 2, COLS.indexOf('estado') + 1).setValue(status);
        sh.getRange(i + 2, COLS.indexOf('actualizado') + 1).setValue(ahora);
        c++;
      }
    });
    return c;
  } finally {
    lock.releaseLock();
  }
}

const json = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
