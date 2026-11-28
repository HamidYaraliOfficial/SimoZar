// وضعیت مشترک برنامه + قالب‌بندی بر پایهٔ تنظیمات
import { Store } from './store.js';
import * as J from './jalali.js';
import { unitOf, formatAmount, digits, compact, parseAmountExpr } from './money.js';

let ls = null;
try { ls = window.localStorage; ls.getItem('x'); } catch (e) { ls = null; }
export const S = new Store(ls);
export const unit = () => unitOf(S.s);
export const dg = s => digits(s, S.s.digits);
export const num = r => formatAmount(r, unit(), { decimals: S.s.decimals, digits: S.s.digits });
export const money = (r, opt) => (S.s.hide && !(opt && opt.force) ? '•••• ' + unit().label : num(r) + ' ' + unit().label);
export const cmp = r => (S.s.hide ? '••' : compact(r, unit(), S.s.digits));
export const amt = str => parseAmountExpr(str, unit(), S.s.decimals);
export const dateStr = iso => { if (!iso) return '—'; const p = J.parts(iso, S.cal); return dg(p.d) + ' ' + J.monthNames(S.cal)[p.m - 1] + ' ' + dg(p.y); };
export const dateShort = iso => { if (!iso) return '—'; const p = J.parts(iso, S.cal); return dg(p.y + '/' + (p.m < 10 ? '0' : '') + p.m + '/' + (p.d < 10 ? '0' : '') + p.d); };
export const dayName = iso => J.WEEKDAYS[J.weekdayIdx(iso)];
export const timeStr = t => dg(t || '');
export const rel = iso => {
  const d = J.diffDays(iso, J.today());
  if (d === 0) return 'امروز'; if (d === 1) return 'فردا'; if (d === -1) return 'دیروز';
  return d > 0 ? dg(d) + ' روز دیگر' : dg(-d) + ' روز پیش';
};
export const PERIODS = { daily: 'روزانه', weekly: 'هفتگی', monthly: 'ماهانه', yearly: 'سالانه' };
export const BUDGET_PERIODS = { week: 'هفتگی', month: 'ماهانه', year: 'سالانه', custom: 'سفارشی' };
export const pctStr = p => dg(Math.round(p)) + '٪';
