// Fechas como texto 'AAAA-MM-DD' en hora local (evita problemas de zona horaria).
export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return toISO(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

export const currentMonth = () => today().slice(0, 7);
export const shiftMonth = (mk, n) => {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const daysInMonth = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const dateInMonth = (mk, day) => `${mk}-${pad(Math.min(Number(day), daysInMonth(mk)))}`;
export const addMonthsKeepDay = (s, n, day) => dateInMonth(shiftMonth(s.slice(0, 7), n), day || Number(s.slice(8, 10)));

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const monthLabel = (mk) => { const [y, m] = mk.split('-').map(Number); return `${cap(MONTHS[m - 1])} ${y}`; };
export const monthShort = (mk) => cap(MON[Number(mk.slice(5, 7)) - 1]);
export const shortDate = (s) => `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]}`;

export function dayLabel(s) {
  const t = today();
  if (s === t) return 'Hoy';
  if (s === addDays(t, -1)) return 'Ayer';
  if (s === addDays(t, 1)) return 'Mañana';
  return `${cap(DAYS[parse(s).getDay()])} ${shortDate(s)}`;
}
