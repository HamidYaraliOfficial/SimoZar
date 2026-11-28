// نمودارهای SVG تعاملی (بدون کتابخانه)
import { h } from './ui.js';
import { cmp, dg } from './ctx.js';

const NS = 'http://www.w3.org/2000/svg';
function el(tag, a, kids) { const e = document.createElementNS(NS, tag); for (const k in (a || {})) e.setAttribute(k, a[k]); (kids || []).forEach(c => e.appendChild(c)); return e; }
const tipBox = () => h('div', { class: 'tip' }, 'برای دیدن جزئیات لمس کنید');

/** نمودار ستونی مقایسه‌ای: data = [{label, a, b, tip}] */
export function barChart(data, colors) {
  const W = 340, H = 170, pl = 6, pb = 24, pt = 8, ph = H - pb - pt;
  const max = Math.max(1, ...data.map(d => Math.max(d.a, d.b)));
  const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H });
  for (let i = 0; i <= 3; i++) { const y = pt + ph - ph * i / 3; svg.appendChild(el('line', { x1: pl, x2: W - pl, y1: y, y2: y, stroke: 'var(--bd)', 'stroke-width': 1, 'stroke-dasharray': i ? '3 4' : '0' })); }
  const slot = (W - pl * 2) / data.length, bw = Math.min(16, slot / 3);
  const tip = tipBox(); let selG = null;
  data.forEach((d, i) => {
    const cx = pl + slot * i + slot / 2, g = el('g', { style: 'cursor:pointer' });
    [[d.a, colors[0], -bw / 2 - 1], [d.b, colors[1], bw / 2 + 1]].forEach(p => {
      const bh = Math.max(p[0] > 0 ? 2 : 0, p[0] / max * ph);
      g.appendChild(el('rect', { x: cx + p[2] - bw / 2, y: pt + ph - bh, width: bw, height: bh, rx: 4, fill: p[1] }));
    });
    g.appendChild(el('rect', { x: cx - slot / 2, y: 0, width: slot, height: H, fill: 'transparent' }));
    const lb = el('text', { x: cx, y: H - 7, 'text-anchor': 'middle' }); lb.textContent = d.label; g.appendChild(lb);
    g.addEventListener('click', () => { if (selG) selG.setAttribute('opacity', 1); data.forEach(() => 0); svg.querySelectorAll('g').forEach(x => x.setAttribute('opacity', x === g ? 1 : .45)); selG = g; tip.textContent = d.tip; });
    svg.appendChild(g);
  });
  return h('div', { class: 'chart' }, svg, tip);
}

/** نمودار خطی/ناحیه‌ای: pts = [{label, v, tip}] */
export function lineChart(pts, color) {
  const W = 340, H = 160, pl = 8, pr = 8, pb = 24, pt = 12, pw = W - pl - pr, ph = H - pb - pt;
  const vals = pts.map(p => p.v), mn = Math.min(0, ...vals), mx = Math.max(1, ...vals), rg = (mx - mn) || 1;
  const X = i => pl + (pts.length === 1 ? pw / 2 : pw * i / (pts.length - 1)), Y = v => pt + ph - (v - mn) / rg * ph;
  const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H });
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  svg.appendChild(el('defs', {}, [el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: '0', 'stop-color': color, 'stop-opacity': '.35' }), el('stop', { offset: '1', 'stop-color': color, 'stop-opacity': '0' })])]));
  if (mn < 0) svg.appendChild(el('line', { x1: pl, x2: W - pr, y1: Y(0), y2: Y(0), stroke: 'var(--bd)', 'stroke-dasharray': '3 4' }));
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  svg.appendChild(el('path', { d: line + 'L' + X(pts.length - 1).toFixed(1) + ' ' + (pt + ph) + 'L' + X(0).toFixed(1) + ' ' + (pt + ph) + 'Z', fill: 'url(#' + id + ')' }));
  svg.appendChild(el('path', { d: line, fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  const dot = el('circle', { r: 5, fill: color, stroke: '#fff', 'stroke-width': 2, cx: -20, cy: -20 }); svg.appendChild(dot);
  const step = Math.ceil(pts.length / 6);
  pts.forEach((p, i) => { if (i % step === 0 || i === pts.length - 1) { const t = el('text', { x: X(i), y: H - 7, 'text-anchor': 'middle' }); t.textContent = p.label; svg.appendChild(t); } });
  const tip = tipBox();
  const pick = ev => {
    const r = svg.getBoundingClientRect(), cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width * W;
    let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.abs(X(i) - cx); if (d < bd) { bd = d; bi = i; } });
    dot.setAttribute('cx', X(bi)); dot.setAttribute('cy', Y(pts[bi].v)); tip.textContent = pts[bi].tip;
  };
  svg.addEventListener('click', pick); svg.addEventListener('touchmove', pick);
  return h('div', { class: 'chart' }, svg, tip);
}

/** نمودار دونات: items = [{label, v, color, tip}] */
export function donut(items, centerTop, centerBottom) {
  const total = items.reduce((s, i) => s + i.v, 0) || 1, R = 62, C = 2 * Math.PI * R;
  const svg = el('svg', { viewBox: '0 0 180 180', style: 'max-width:220px;margin:0 auto' });
  const tip = tipBox(); let off = 0; const segs = [];
  if (!items.length) svg.appendChild(el('circle', { cx: 90, cy: 90, r: R, fill: 'none', stroke: 'var(--bd)', 'stroke-width': 22 }));
  items.forEach(it => {
    const len = it.v / total * C, c = el('circle', { cx: 90, cy: 90, r: R, fill: 'none', stroke: it.color, 'stroke-width': 22, 'stroke-dasharray': Math.max(0, len - 1.5) + ' ' + (C - Math.max(0, len - 1.5)), 'stroke-dashoffset': -off, transform: 'rotate(-90 90 90)', style: 'cursor:pointer' });
    off += len; segs.push(c);
    c.addEventListener('click', () => { segs.forEach(s => s.setAttribute('stroke-width', s === c ? 27 : 22)); tip.textContent = it.tip; });
    svg.appendChild(c);
  });
  const t1 = el('text', { x: 90, y: 86, 'text-anchor': 'middle', style: 'font-size:12px' }); t1.textContent = centerTop || '';
  const t2 = el('text', { x: 90, y: 106, 'text-anchor': 'middle', style: 'font-size:14px;font-weight:700;fill:var(--tx)' }); t2.textContent = centerBottom || '';
  svg.appendChild(t1); svg.appendChild(t2);
  const legend = h('div', { class: 'legend' }, items.slice(0, 8).map(it => h('span', null, h('i', { style: { background: it.color } }), it.label + ' ' + dg(Math.round(it.v / total * 100)) + '٪')));
  return h('div', { class: 'chart' }, svg, tip, legend);
}
export const progress = (pct, level) => h('div', { class: 'pbar ' + (level || '') }, h('i', { style: { width: Math.max(0, Math.min(100, pct)) + '%' } }));
export { cmp };
