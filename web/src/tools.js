// ماشین‌حساب‌های مالی (توابع خالص)
export function pmt(P, annualPct, n) {
  if (!(P > 0) || !(n > 0)) return 0;
  const r = annualPct / 1200;
  return r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
}
export function loanSchedule(P, annualPct, n) {
  const pay = pmt(P, annualPct, n), r = annualPct / 1200; let bal = P, totalInt = 0; const rows = [];
  for (let k = 1; k <= n; k++) {
    const interest = bal * r, principal = pay - interest; bal = Math.max(0, bal - principal); totalInt += interest;
    rows.push({ n: k, pay, interest, principal, bal });
  }
  return { pay, total: pay * n, interest: totalInt, rows };
}
/** پس‌انداز ماهانهٔ لازم برای رسیدن به هدف (سود مرکب ماهانه) */
export function savingsPlan({ target, current, months, annualPct }) {
  if (!(months > 0)) return 0;
  const r = (annualPct || 0) / 1200, have = current || 0;
  if (r === 0) return Math.max(0, (target - have) / months);
  const g = Math.pow(1 + r, months);
  return Math.max(0, (target - have * g) * r / (g - 1));
}
export function splitBill(total, people, tipPct, step) {
  const n = Math.max(1, Math.round(people)), tip = total * (tipPct || 0) / 100, all = total + tip, st = step > 0 ? step : 1;
  const each = Math.ceil(all / n / st) * st; // به بالاترین واحد نمایشی گرد می‌شود تا مجموع سهم‌ها کم نیاید
  return { tip, all, each, n };
}
