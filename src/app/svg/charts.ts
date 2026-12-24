import type { GroupDef } from '../../content/schema';

export function powerDonutSVG(powers: Record<string, number>, groups: GroupDef[]): string {
  const R = 40;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const ring = groups.map((group) => {
    const v = Math.max(0, Number(powers[group.id]) || 0);
    const len = Math.max(0, v / 100 * C - (v > 0 ? 1.2 : 0));
    const off = -(acc / 100 * C);
    acc += v;
    return `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${group.color}" stroke-width="13" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 50 50)"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 100" role="img" aria-label="${groups.length} 类阶层政治权力占比"><circle cx="50" cy="50" r="${R}" fill="none" stroke="#e7eae4" stroke-width="13"/>${ring}</svg>`;
}

export function sparkline(values: number[], color: string): string {
  let vals = values;
  if (vals.length < 2) vals = [vals[0] || 0, vals[0] || 0];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const pts = vals.map((v, i) => [i / (vals.length - 1) * 300, 82 - (v - min) / range * 68]);
  const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `M${pts[0][0].toFixed(1)} 82 L` + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + ' L300 82 Z';
  const id = 'spark-' + color.replace('#', '');
  const last = pts[pts.length - 1];
  return `<svg viewBox="0 0 300 90" preserveAspectRatio="none" role="img" aria-label="历史走势"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".26"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>${[20, 40, 60].map((y) => `<line x1="0" y1="${y}" x2="300" y2="${y}" stroke="#e3e6df" stroke-width="1" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>`).join('')}<path d="${area}" fill="url(#${id})"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6" fill="${color}" stroke="#fffefa" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>`;
}