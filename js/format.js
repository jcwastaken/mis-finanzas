// Formato de dinero en lempiras.
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const money = (n) => `${n < -0.004 ? '-' : ''}L ${nf2.format(Math.abs(n || 0))}`;
export const money0 = (n) => `${n <= -0.5 ? '-' : ''}L ${nf0.format(Math.abs(Math.round(n || 0)))}`;
export const usd = (n) => `$${nf2.format(n || 0)}`;
export const pct = (x, digits = 0) => `${((x || 0) * 100).toFixed(digits)}%`;
