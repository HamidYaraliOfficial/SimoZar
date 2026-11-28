// توابع کمکی گزارش/نمودار مشترک بین صفحه‌ها
import { S, dg, money, dateStr } from './ctx.js';
import * as J from './jalali.js';

export const RANGES = [{ v: 'week', l: 'هفته جاری' }, { v: 'month', l: 'ماه جاری' }, { v: '3m', l: 'سه ماه' }, { v: '6m', l: 'شش ماه' }, { v: 'year', l: 'سال جاری' }];

/** بازهٔ [from,to] یک گزینهٔ زمانی */
export function rangeOf(r, now) {
  const t = now || J.today(), cal = S.cal;
  if (r === 'week') { const s = J.startOfWeek(t); return [s, J.addDays(s, 6)]; }
  if (r === 'month') return J.monthRange(t, cal);
  if (r === '3m') return [J.monthRange(J.addMonths(t, -2, cal), cal)[0], J.monthRange(t, cal)[1]];
  if (r === '6m') return [J.monthRange(J.addMonths(t, -5, cal), cal)[0], J.monthRange(t, cal)[1]];
  return J.yearRange(t, cal);
}
/** بازهٔ قبلی هم‌طول */
export function prevRange(from, to) {
  const n = J.diffDays(to, from) + 1; return [J.addDays(from, -n), J.addDays(from, -1)];
}
const shortM = m => (m.length > 5 ? m.slice(0, 4) : m);

/** سطل‌های نمودار جریان مالی */
export function flowBuckets(r, accId, now) {
  const [from, to] = rangeOf(r, now), cal = S.cal, out = [];
  const mk = (f, t, label, title) => { const x = S.totals(f, t, accId); out.push({ label, a: x.income, b: x.expense, tip: title + ' — درآمد: ' + money(x.income) + ' | هزینه: ' + money(x.expense) }); };
  if (r === 'week') {
    for (let i = 0; i < 7; i++) { const d = J.addDays(from, i); mk(d, d, J.WD_SHORT[i], J.WEEKDAYS[i] + ' ' + dateStr(d)); }
  } else if (r === 'month') {
    let s = from, n = 1; while (s <= to) { const e = J.addDays(s, 6) > to ? to : J.addDays(s, 6); mk(s, e, dg(n), 'هفتهٔ ' + dg(n) + ' (' + dateStr(s) + ' تا ' + dateStr(e) + ')'); s = J.addDays(e, 1); n++; }
  } else {
    let s = from; const names = J.monthNames(cal);
    while (s <= to) { const [f, e] = J.monthRange(s, cal), p = J.parts(s, cal); mk(f, e, shortM(names[p.m - 1]), names[p.m - 1] + ' ' + dg(p.y)); s = J.addDays(e, 1); }
  }
  return out;
}
/** روند موجودی: مانده‌ی کل حساب‌ها در پایان هر روز/ماه (دقیق از تراکنش‌ها) */
export function balanceTrend(r, accId, now) {
  const t = now || J.today(); const [from0, to0] = rangeOf(r, t), cal = S.cal;
  const accs = S.d.accounts.filter(a => !a.archived && (!accId || a.id === accId));
  const ids = new Set(accs.map(a => a.id));
  const opening = accs.reduce((s, a) => s + a.opening, 0);
  const delta = (from, to) => { let b = 0; for (const x of S.d.txs) { if (x.date < from || x.date > to) continue; if (x.type === 'income' && ids.has(x.acc)) b += x.amount; else if (x.type === 'expense' && ids.has(x.acc)) b -= x.amount; else if (x.type === 'transfer') { if (ids.has(x.to)) b += x.amount; if (ids.has(x.acc)) b -= x.amount; } } return b; };
  const before = (d) => opening + delta('0000-01-01', J.addDays(d, -1));
  const pts = []; const to = to0 > t ? t : to0;
  const monthly = r !== 'week' && r !== 'month';
  if (!monthly) { let run = before(from0); for (let d = from0; d <= to; d = J.addDays(d, 1)) { run += delta(d, d); const p = J.parts(d, cal); pts.push({ label: dg(p.d), v: run, tip: dateStr(d) + ' — موجودی: ' + money(run) }); } }
  else { let s = from0; const names = J.monthNames(cal); while (s <= to) { const [f, e] = J.monthRange(s, cal); const v = opening + delta('0000-01-01', e > t ? t : e); const p = J.parts(s, cal); pts.push({ label: shortM(names[p.m - 1]), v, tip: names[p.m - 1] + ' ' + dg(p.y) + ' — موجودی پایان دوره: ' + money(v) }); s = J.addDays(e, 1); } }
  return pts;
}
export const catColor = id => { const c = S.cat(id); return c ? c.color : '#98A2B3'; };
export const catIcon = id => { const c = S.cat(id); return c ? c.icon : '•'; };
export function txVisual(t) {
  if (t.type === 'transfer') return { icon: '⇄', color: '#155EEF' };
  if (t.src === 'debt') return { icon: '🤝', color: '#667085' };
  if (t.src === 'inst') return { icon: '🧾', color: '#667085' };
  if (t.src === 'fee') return { icon: '🏦', color: '#667085' };
  return { icon: catIcon(t.cat), color: catColor(t.cat) };
}
export function txTitle(t) {
  if (t.title) return t.title;
  if (t.type === 'transfer') return 'انتقال بین حساب‌ها';
  return S.catName(t.cat);
}

// ---------- بینش‌های هوشمند (محلی) ----------
import { pctStr, rel as relFn } from './ctx.js';
export function buildInsights() {
  const out = [], st = S.monthStats(), t = J.today();
  const P = n => pctStr(Math.abs(n));
  if (st.savingsRate !== null) {
    const r = st.savingsRate * 100;
    out.push(r >= 20 ? { i: '🌱', l: 'good', x: 'نرخ پس‌انداز این ماه ' + P(r) + ' است؛ عالی پیش می‌روید.' }
      : r >= 0 ? { i: '💡', l: 'warn', x: 'نرخ پس‌انداز این ماه ' + P(r) + ' است. هدف خوب: حداقل ۲۰٪ درآمد.' }
        : { i: '⚠️', l: 'bad', x: 'هزینه‌های این ماه از درآمد بیشتر شده است (' + money(-st.net) + ' کسری).' });
  }
  if (st.prevSoFar > 0 && st.elapsed >= 3) {
    const d = (st.expense - st.prevSoFar) / st.prevSoFar * 100;
    if (Math.abs(d) >= 10) out.push(d > 0 ? { i: '📈', l: 'warn', x: 'تا امروز ' + P(d) + ' بیشتر از همین زمان ماه قبل خرج کرده‌اید.' } : { i: '📉', l: 'good', x: 'تا امروز ' + P(d) + ' کمتر از همین زمان ماه قبل خرج کرده‌اید.' });
  }
  if (st.expense > 0 && st.daysLeft > 0 && st.elapsed >= 7) out.push({ i: '🔮', l: st.income > 0 && st.projected > st.income ? 'bad' : '', x: 'با روند فعلی، هزینهٔ پایان ماه حدود ' + money(st.projected) + ' می‌شود.' });
  if (st.topCat) out.push({ i: '🔎', l: 'warn', x: 'هزینهٔ «' + S.catName(st.topCat.cat) + '» ' + P(st.topCat.pct) + ' نسبت به ماه قبل بیشتر شده است.' });
  const fc = S.forecast(30); if (fc.min.balance < 0) out.push({ i: '🚨', l: 'bad', x: 'طبق پیش‌بینی، حدود ' + dateStr(fc.min.date) + ' موجودی کل شما منفی می‌شود.' });
  const soon = S.reminders().filter(r => r.kind !== 'budget' && r.status !== 'overdue').length; if (soon) out.push({ i: '⏰', l: 'warn', x: dg(soon) + ' سررسید در چند روز آینده دارید.' });
  return out.slice(0, 4);
}
export function sparkline(vals, w, h, color) {
  if (vals.length < 2) return null;
  const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), rg = (mx - mn) || 1;
  const pts = vals.map((v, i) => (i / (vals.length - 1) * w).toFixed(1) + ',' + (h - 3 - (v - mn) / rg * (h - 6)).toFixed(1)).join(' ');
  const d = document.createElement('span'); d.style.display = 'block'; d.style.position = 'relative'; d.style.zIndex = 1;
  d.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" preserveAspectRatio="none"><polyline fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="' + pts + '"/></svg>';
  return d;
}
export function ringSvg(score, color) {
  const R = 34, C = 2 * Math.PI * R, off = C * (1 - score / 100);
  return '<svg viewBox="0 0 88 88"><circle cx="44" cy="44" r="' + R + '" fill="none" stroke="var(--chip)" stroke-width="9"/><circle cx="44" cy="44" r="' + R + '" fill="none" stroke="' + color + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 44 44)"/></svg>';
}

export const accentColor = () => (getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() || '#0E9F6E');
