// پول: همهٔ مبالغ به‌صورت عدد صحیح «ریال» ذخیره می‌شوند؛ نمایش/ورودی با ضریب واحد (تومان=۱۰، ریال=۱).
export const MAX_RIAL = 9e15; // کمتر از Number.MAX_SAFE_INTEGER

export const UNITS = {
  toman: { label: 'تومان', factor: 10 },
  rial: { label: 'ریال', factor: 1 }
};
export function unitOf(settings) {
  if (settings.unit === 'custom') return { label: settings.unitLabel || 'واحد', factor: Math.max(1, Math.round(settings.unitFactor || 1)) };
  return UNITS[settings.unit] || UNITS.toman;
}

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';
/** ارقام فارسی/عربی → انگلیسی */
export function toEnDigits(s) {
  return String(s == null ? '' : s)
    .replace(/[۰-۹]/g, c => String(FA.indexOf(c)))
    .replace(/[٠-٩]/g, c => String(AR.indexOf(c)))
    .replace(/[٬،]/g, ',').replace(/٫/g, '.');
}
export function toFaDigits(s) { return String(s).replace(/\d/g, d => FA[+d]); }
export function digits(s, mode) { return mode === 'en' ? String(s) : toFaDigits(s); }

/** رشتهٔ ورودی کاربر (در واحد نمایش) → ریال صحیح، یا null اگر نامعتبر */
export function parseAmount(str, unit, decimals) {
  const t = toEnDigits(str).replace(/[\s,]/g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const parts = t.split('.');
  const dec = Math.max(0, decimals | 0);
  const frac = (parts[1] || '').slice(0, dec);
  const intPart = parts[0];
  if (intPart.length > 16) return null;
  let whole = Number(intPart) * unit.factor;
  let fracRial = 0;
  if (frac) fracRial = Math.round(Number('0.' + frac) * unit.factor);
  const total = whole + fracRial;
  if (!isFinite(total) || total > MAX_RIAL) return null;
  return total;
}

function group(intStr, sep) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep); }

/** ریال → متن قابل نمایش بدون برچسب واحد */
export function formatAmount(rial, unit, opts) {
  const o = opts || {};
  const dec = o.decimals | 0;
  const neg = rial < 0;
  const a = Math.abs(Math.round(rial));
  const q = Math.floor(a / unit.factor);
  const r = a % unit.factor;
  let s = group(String(q), ',');
  if (dec > 0 && unit.factor > 1) {
    let f = (r / unit.factor).toFixed(dec).slice(2);
    f = f.replace(/0+$/, '');
    if (f) s += '.' + f;
  }
  if (o.digits !== 'en') s = toFaDigits(s).replace(/,/g, '٬').replace(/\./g, '٫');
  return (neg ? '−' : '') + s;
}
/** نسخهٔ فشرده برای نمودار: ۱٫۲ م، ۳۵۰ هزار */
export function compact(rial, unit, mode) {
  const v = Math.abs(rial) / unit.factor;
  let s;
  if (v >= 1e9) s = (v / 1e9).toFixed(1).replace(/\.0$/, '') + ' میلیارد';
  else if (v >= 1e6) s = (v / 1e6).toFixed(1).replace(/\.0$/, '') + ' م';
  else if (v >= 1e3) s = (v / 1e3).toFixed(0) + ' هزار';
  else s = String(Math.round(v));
  s = digits(s, mode);
  return mode === 'en' ? s : s.replace(/\./g, '٫');
}

/** ارزیابی امن عبارت ریاضی (+ - × ÷ پرانتز) بدون eval؛ null اگر نامعتبر */
export function evalExpr(str) {
  const t = toEnDigits(str).replace(/[\s,]/g, '').replace(/[×xX*]/g, '*').replace(/[÷/]/g, '/').replace(/[−–]/g, '-');
  if (!t || !/^[\d.+\-*/()]+$/.test(t)) return null;
  let i = 0;
  const peek = () => t[i];
  function num() { let s = ''; while (i < t.length && /[\d.]/.test(t[i])) s += t[i++]; if (s === '' || s.split('.').length > 2) throw new Error('n'); return parseFloat(s); }
  function factor() { if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('p'); i++; return v; } if (peek() === '-') { i++; return -factor(); } return num(); }
  function term() { let v = factor(); while (peek() === '*' || peek() === '/') { const op = t[i++]; const r = factor(); if (op === '/' && r === 0) throw new Error('z'); v = op === '*' ? v * r : v / r; } return v; }
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const op = t[i++]; const r = term(); v = op === '+' ? v + r : v - r; } return v; }
  try { const v = expr(); return i === t.length && isFinite(v) ? v : null; } catch (e) { return null; }
}
export const isExpr = str => /[+\-×÷*/x()]/.test(toEnDigits(str).replace(/^\s*-/, ''));
/** مبلغ یا عبارت ← ریال صحیح (>0)، یا null */
export function parseAmountExpr(str, unit, decimals) {
  const plain = parseAmount(str, unit, decimals);
  if (plain !== null) return plain;
  const v = evalExpr(str);
  if (v === null || v <= 0) return null;
  const r = Math.round(v * unit.factor);
  return r > 0 && r <= MAX_RIAL ? r : null;
}
