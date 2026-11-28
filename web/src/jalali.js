// تقویم شمسی (الگوریتم jalaali) + کمک‌تابع‌های تاریخ ISO (YYYY-MM-DD)
const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy, withoutLeap) {
  const bl = BREAKS.length, gy = jy + 621;
  let leapJ = -14, jp = BREAKS[0], jm, jump = 0, leap, leapG, march, n, i;
  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('Invalid Jalaali year ' + jy);
  for (i = 1; i < bl; i += 1) {
    jm = BREAKS[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  march = 20 + leapJ - leapG;
  if (withoutLeap) return { gy, march };
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy, jm, jd) {
  const r = jalCal(jy, true);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(gy, 3, r.march);
  let jd, jm, k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy, jm, jd }; }
    k -= 186;
  } else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
  jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export const J_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export const G_MONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
// ایندکس 0 = شنبه
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const WD_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const p2 = n => (n < 10 ? '0' : '') + n;
export const isoOf = (y, m, d) => y + '-' + p2(m) + '-' + p2(d);
export function parseISO(iso) { const p = iso.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
export function jdnOf(iso) { const o = parseISO(iso); return g2d(o.y, o.m, o.d); }
export function isoFromJdn(jdn) { const g = d2g(jdn); return isoOf(g.gy, g.gm, g.gd); }
export function today() { const n = new Date(); return isoOf(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
export function nowTime() { const n = new Date(); return p2(n.getHours()) + ':' + p2(n.getMinutes()); }
export function addDays(iso, n) { return isoFromJdn(jdnOf(iso) + n); }
export function diffDays(a, b) { return jdnOf(a) - jdnOf(b); }
/** 0 = شنبه ... 6 = جمعه */
export function weekdayIdx(iso) { return mod(jdnOf(iso) + 2, 7); }
export function startOfWeek(iso) { return addDays(iso, -weekdayIdx(iso)); }

export function toJ(iso) { return d2j(jdnOf(iso)); }
export function fromJ(jy, jm, jd) { return isoFromJdn(j2d(jy, jm, jd)); }
export function isLeapJ(jy) { return jalCal(jy, false).leap === 0; }
export function jMonthLen(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : (isLeapJ(jy) ? 30 : 29); }
export function gMonthLen(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

/** بازهٔ ماه (شمسی یا میلادی) شامل iso */
export function monthRange(iso, cal) {
  if (cal === 'gregorian') {
    const o = parseISO(iso);
    return [isoOf(o.y, o.m, 1), isoOf(o.y, o.m, gMonthLen(o.y, o.m))];
  }
  const j = toJ(iso);
  return [fromJ(j.jy, j.jm, 1), fromJ(j.jy, j.jm, jMonthLen(j.jy, j.jm))];
}
export function addMonths(iso, n, cal) {
  if (cal === 'gregorian') {
    const o = parseISO(iso);
    let t = o.y * 12 + (o.m - 1) + n;
    const y = Math.floor(t / 12), m = (t % 12 + 12) % 12 + 1;
    return isoOf(y, m, Math.min(o.d, gMonthLen(y, m)));
  }
  const j = toJ(iso);
  const t = j.jy * 12 + (j.jm - 1) + n;
  const jy = Math.floor(t / 12), jm = ((t % 12) + 12) % 12 + 1;
  return fromJ(jy, jm, Math.min(j.jd, jMonthLen(jy, jm)));
}
export function yearRange(iso, cal) {
  if (cal === 'gregorian') { const o = parseISO(iso); return [isoOf(o.y, 1, 1), isoOf(o.y, 12, 31)]; }
  const j = toJ(iso);
  return [fromJ(j.jy, 1, 1), fromJ(j.jy, 12, jMonthLen(j.jy, 12))];
}
export function monthLabel(iso, cal) {
  if (cal === 'gregorian') { const o = parseISO(iso); return G_MONTHS[o.m - 1] + ' ' + o.y; }
  const j = toJ(iso); return J_MONTHS[j.jm - 1] + ' ' + j.jy;
}
/** مولفه‌های تاریخ بر اساس تقویم: {y,m,d} */
export function parts(iso, cal) {
  if (cal === 'gregorian') return parseISO(iso);
  const j = toJ(iso); return { y: j.jy, m: j.jm, d: j.jd };
}
export function fromParts(y, m, d, cal) { return cal === 'gregorian' ? isoOf(y, m, d) : fromJ(y, m, d); }
export function monthLen(y, m, cal) { return cal === 'gregorian' ? gMonthLen(y, m) : jMonthLen(y, m); }
export function monthNames(cal) { return cal === 'gregorian' ? G_MONTHS : J_MONTHS; }
/** افزودن دوره: daily | weekly | monthly | yearly */
export function addPeriod(iso, period, n, cal) {
  if (period === 'daily') return addDays(iso, n);
  if (period === 'weekly') return addDays(iso, 7 * n);
  if (period === 'yearly') return addMonths(iso, 12 * n, cal);
  return addMonths(iso, n, cal);
}
export function validISO(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const o = parseISO(s);
  if (o.m < 1 || o.m > 12 || o.d < 1) return false;
  return o.d <= gMonthLen(o.y, o.m);
}
