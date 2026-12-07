// Gráficas hechas a mano con SVG (sin librerías).

// Dona: segments = [{ value, color }]
export function donut(segments, { size = 150, stroke = 20, center = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const gap = segments.length > 1 ? 2 : 0;
  let offset = 0;
  const arcs = total > 0
    ? segments.map((s) => {
        const len = (s.value / total) * c;
        const visible = Math.max(0, len - gap);
        const arc = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${s.color}" stroke-width="${stroke}"
          stroke-dasharray="${visible} ${c - visible}" stroke-dashoffset="${-offset}"/>`;
        offset += len;
        return arc;
      }).join('')
    : '';
  return `<div class="donut" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>${arcs}
    </svg>
    <div class="donut-center">${center}</div>
  </div>`;
}

// Barras agrupadas: items = [{ label, income, expense }]
export function bars(items, { height = 160 } = {}) {
  const w = 320;
  const base = height - 20;
  const max = Math.max(1, ...items.flatMap((i) => [i.income, i.expense]));
  const slot = w / items.length;
  const bw = Math.min(16, slot / 3);
  const cols = items.map((it, i) => {
    const x = i * slot + slot / 2;
    const hi = (it.income / max) * (base - 8);
    const he = (it.expense / max) * (base - 8);
    return `<rect x="${x - bw - 1}" y="${base - hi}" width="${bw}" height="${hi}" rx="3" fill="var(--inc)"><title>Ingresos ${Math.round(it.income)}</title></rect>
      <rect x="${x + 1}" y="${base - he}" width="${bw}" height="${he}" rx="3" fill="var(--exp)"><title>Gastos ${Math.round(it.expense)}</title></rect>
      <text x="${x}" y="${height - 4}" text-anchor="middle" class="axis">${it.label}</text>`;
  }).join('');
  return `<svg class="bars" viewBox="0 0 ${w} ${height}" role="img" aria-label="Ingresos y gastos por mes">
    <line x1="0" x2="${w}" y1="${base}" y2="${base}" stroke="var(--line)"/>${cols}</svg>`;
}
