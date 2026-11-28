// ابزارهای مالی، سلامت داده‌ها، خروجی Excel و گزارش PDF (چاپ سیستم)
import { S, dg, num, money, amt, unit, dateStr, dateShort, dayName, pctStr, cmp, BUDGET_PERIODS } from './ctx.js';
import { h, icon, openSheet, liveSheet, toast, confirmBox, field, chips, amountInput, dateField, emptyState, clear } from './ui.js';
import * as J from './jalali.js';
import { loanSchedule, savingsPlan, splitBill } from './tools.js';
import { makeXlsx } from './xlsx.js';
import { RANGES, rangeOf, txTitle } from './lib.js';
import { isOp } from './store.js';
import { txRow } from './pages1.js';
import { saveFile } from './pages4.js';

const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('span', { class: 'bold num', style: { textAlign: 'left' } }, v));
const numIn = (v, ph) => h('input', { class: 'input', type: 'number', inputMode: 'decimal', value: v, placeholder: ph || '', style: 'direction:ltr;text-align:center' });
const activeAccs = () => S.d.accounts.filter(a => !a.archived);

// ===================== ابزارها =====================
export function openTools() {
  openSheet('ابزارهای مالی', close => h('div', null,
    [['🏦', 'ماشین‌حساب وام و اقساط', 'قسط ماهانه، سود کل و جدول بازپرداخت', openLoan], ['🎯', 'برنامه‌ریز پس‌انداز', 'چقدر در ماه پس‌انداز کنم تا به هدف برسم؟', openSavingsCalc], ['🍽', 'تقسیم هزینه', 'سهم هر نفر با انعام اختیاری', openSplit]].map(x =>
      h('button', { class: 'tile tap', style: { width: '100%', textAlign: 'right' }, onclick: x[3] }, h('div', { class: 'ti' }, x[0]), h('div', { class: 'grow' }, h('div', { class: 'bold' }, x[1]), h('div', { class: 'small muted' }, x[2])), icon('chev')))), { full: true });
}
function openLoan() {
  openSheet('ماشین‌حساب وام', () => {
    const P = amountInput(null), rate = numIn('18'), months = numIn('12'), res = h('div'), err = h('div', { class: 'err' });
    function calc() {
      clear(res); err.textContent = '';
      const p = P.get(), r = Number(rate.value), n = Math.round(Number(months.value));
      if (p === null) return void (err.textContent = 'مبلغ وام را وارد کنید.');
      if (!(r >= 0 && r <= 200)) return void (err.textContent = 'نرخ سود سالانه (۰ تا ۲۰۰٪) نامعتبر است.');
      if (!(n >= 1 && n <= 600)) return void (err.textContent = 'تعداد ماه‌ها (۱ تا ۶۰۰) نامعتبر است.');
      const s = loanSchedule(p, r, n);
      res.appendChild(h('div', { class: 'res-box' }, h('div', { class: 'small muted' }, 'قسط ماهانه'), h('div', { class: 'big num' }, money(Math.round(s.pay), { force: true })),
        kv('مجموع بازپرداخت', money(Math.round(s.total), { force: true })), kv('مجموع سود', money(Math.round(s.interest), { force: true })), kv('سود نسبت به اصل وام', pctStr(s.interest / p * 100))));
      const shown = Math.min(n, 12);
      res.appendChild(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tbl' }, h('tr', null, ['قسط', 'اصل', 'سود', 'مانده'].map(x => h('th', null, x))), s.rows.slice(0, shown).map(r2 => h('tr', null, h('td', null, dg(r2.n)), h('td', { class: 'n' }, cmp(Math.round(r2.principal))), h('td', { class: 'n' }, cmp(Math.round(r2.interest))), h('td', { class: 'n' }, cmp(Math.round(r2.bal))))))));
      if (n > shown) res.appendChild(h('div', { class: 'small muted' }, 'فقط ' + dg(shown) + ' قسط اول نمایش داده شد.'));
      res.appendChild(h('button', { class: 'btn block', style: { marginTop: '12px' }, onclick: () => openLoanToInstallment(Math.round(s.pay), n, Math.round(s.total)) }, 'ثبت به‌عنوان قسط در برنامه'));
    }
    return h('div', null, field('مبلغ وام (' + unit().label + ')', P), h('div', { class: 'grid2' }, field('سود سالانه (٪)', rate), field('تعداد ماه‌ها', months)), err, h('button', { class: 'btn block', onclick: calc }, 'محاسبه'), res);
  });
}
function openLoanToInstallment(pay, n, total) {
  const accs = activeAccs(); if (!accs.length) return toast('ابتدا یک حساب بسازید.');
  let acc = accs[0].id;
  openSheet('ثبت قسط', close => {
    const name = h('input', { class: 'input', placeholder: 'مثلاً: وام خودرو' }), first = dateField(J.addMonths(J.today(), 1, S.cal)), err = h('div', { class: 'err' });
    return h('div', null, field('نام قسط', name), field('تاریخ اولین قسط', first), field('حساب پرداخت', chips(accs.map(a => ({ v: a.id, l: a.name })), acc, v => (acc = v))), err,
      h('button', { class: 'btn block', onclick: () => { try { S.addInstallment({ name: name.value, amount: pay, count: n, total, first: first.get(), period: 'monthly', acc }); close(); toast('قسط به برنامه اضافه شد'); } catch (e) { err.textContent = e.message; } } }, 'ثبت'));
  });
}
function openSavingsCalc() {
  openSheet('برنامه‌ریز پس‌انداز', () => {
    const T = amountInput(null), C = amountInput(null), months = numIn('12'), rate = numIn('0'), res = h('div'), err = h('div', { class: 'err' });
    return h('div', null, field('مبلغ هدف (' + unit().label + ')', T), field('پس‌انداز فعلی (اختیاری)', C), h('div', { class: 'grid2' }, field('مدت (ماه)', months), field('سود سالانه (٪)', rate)), err,
      h('button', { class: 'btn block', onclick: () => { clear(res); err.textContent = ''; const t = T.get(), c = C.raw() ? C.get() : 0, m = Math.round(Number(months.value)), r = Number(rate.value);
        if (t === null) return void (err.textContent = 'مبلغ هدف را وارد کنید.'); if (c === null) return void (err.textContent = 'پس‌انداز فعلی نامعتبر است.'); if (!(m >= 1 && m <= 600)) return void (err.textContent = 'مدت نامعتبر است.'); if (!(r >= 0 && r <= 200)) return void (err.textContent = 'سود نامعتبر است.');
        const need = Math.ceil(savingsPlan({ target: t, current: c, months: m, annualPct: r }));
        res.appendChild(h('div', { class: 'res-box' }, h('div', { class: 'small muted' }, 'پس‌انداز ماهانهٔ لازم'), h('div', { class: 'big num' }, money(need, { force: true })), kv('جمع واریزی‌ها', money(need * m, { force: true })), kv('هدف', money(t, { force: true }))));
        res.appendChild(h('button', { class: 'btn block', onclick: () => { try { S.addGoal({ title: 'هدف پس‌انداز', target: t, deadline: J.addMonths(J.today(), m, S.cal) }); toast('هدف ساخته شد'); } catch (e) { toast(e.message); } } }, 'ساخت هدف از روی این برنامه')); } }, 'محاسبه'), res);
  });
}
function openSplit() {
  openSheet('تقسیم هزینه', () => {
    const T = amountInput(null), people = numIn('2'), tip = numIn('0'), res = h('div'), err = h('div', { class: 'err' });
    const go = () => { clear(res); err.textContent = ''; const t = T.get(); if (t === null) return void (err.textContent = 'مبلغ کل را وارد کنید.'); const n = Math.round(Number(people.value)); if (!(n >= 1 && n <= 100)) return void (err.textContent = 'تعداد نفرات نامعتبر است.'); const s = splitBill(t, n, Number(tip.value) || 0, unit().factor);
      res.appendChild(h('div', { class: 'res-box' }, h('div', { class: 'small muted' }, 'سهم هر نفر'), h('div', { class: 'big num' }, money(s.each, { force: true })), kv('جمع با انعام', money(Math.round(s.all), { force: true })), kv('انعام', money(Math.round(s.tip), { force: true })))); };
    return h('div', null, field('مبلغ کل (' + unit().label + ')', T), h('div', { class: 'grid2' }, field('تعداد نفرات', people), field('انعام (٪)', tip)), err, h('button', { class: 'btn block', onclick: go }, 'محاسبه'), res);
  });
}

// ===================== سلامت داده‌ها =====================
export function openDataHealth() {
  liveSheet('سلامت داده‌ها', () => {
    const root = h('div', { class: 'vstack', style: '--g:12px' }), dups = S.findDuplicates(), unc = S.uncategorized();
    root.appendChild(h('div', { class: 'card' }, kv('تعداد تراکنش‌ها', dg(S.d.txs.length)), kv('تراکنش‌های احتمالاً تکراری', dg(dups.length) + ' گروه'), kv('بدون دسته‌بندی', dg(unc.length))));
    root.appendChild(h('div', { class: 'card' }, h('h3', null, 'احتمالاً تکراری'), dups.length ? [h('div', { class: 'small muted', style: { marginBottom: '8px' } }, 'تراکنش‌هایی با نوع، مبلغ، حساب، تاریخ و عنوان یکسان.'), dups.map(g => h('div', { style: { marginBottom: '8px' } }, txRow(g[0], { showDate: true }), h('div', { class: 'small warnc' }, dg(g.length) + ' بار ثبت شده'))),
      h('button', { class: 'btn danger block', onclick: async () => { if (!await confirmBox('از هر گروه فقط یک تراکنش نگه داشته شود و بقیه حذف شوند؟', 'حذف تکراری‌ها', true)) return; const snap = S.snapshot(); let n = 0; dups.forEach(g => g.slice(1).forEach(t => { S.d.txs = S.d.txs.filter(x => x.id !== t.id); n++; })); S.commit(); toast(dg(n) + ' تراکنش تکراری حذف شد', () => S.restore(snap)); } }, 'حذف تکراری‌ها')] : emptyState('✅', 'موردی پیدا نشد', '')));
    root.appendChild(h('div', { class: 'card', style: { padding: '4px 14px' } }, h('h3', { style: { marginTop: '12px' } }, 'بدون دسته‌بندی'), unc.length ? unc.slice(0, 30).map(t => txRow(t, { showDate: true })) : emptyState('✅', 'همهٔ تراکنش‌ها دسته دارند', '')));
    return root;
  });
}

// ===================== خروجی Excel =====================
const TYPE_FA = { income: 'درآمد', expense: 'هزینه', transfer: 'انتقال' };
const jstr = iso => { const j = J.toJ(iso), p = n => (n < 10 ? '0' : '') + n; return j.jy + '/' + p(j.jm) + '/' + p(j.jd); };
const inUnit = r => Math.round(r / unit().factor * 10000) / 10000;
export function buildWorkbook() {
  const u = unit().label, t = J.today();
  const tx = [['تاریخ (شمسی)', 'تاریخ (میلادی)', 'ساعت', 'نوع', 'مبلغ (' + u + ')', 'مبلغ (ریال)', 'عنوان', 'دسته‌بندی', 'حساب', 'حساب مقصد', 'برچسب‌ها', 'توضیحات']];
  S.d.txs.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).forEach(x => tx.push([jstr(x.date), x.date, x.time, TYPE_FA[x.type], inUnit(x.amount), x.amount, x.title, x.type === 'transfer' ? '' : S.catName(x.cat), (S.acc(x.acc) || {}).name || '', (S.acc(x.to) || {}).name || '', (x.tags || []).join(' '), x.note]));
  const acc = [['نام حساب', 'نوع', 'بانک', 'موجودی اولیه (' + u + ')', 'موجودی فعلی (' + u + ')', 'بایگانی']]; S.d.accounts.forEach(a => acc.push([a.name, a.type, a.bank, inUnit(a.opening), inUnit(S.balance(a.id)), a.archived ? 'بله' : 'خیر']));
  const dbt = [['نوع', 'نام', 'مبلغ کل (' + u + ')', 'پرداخت/دریافت‌شده (' + u + ')', 'مانده (' + u + ')', 'سررسید (شمسی)', 'وضعیت']]; S.d.debts.forEach(d => dbt.push([d.kind === 'debt' ? 'بدهی' : 'طلب', d.party, inUnit(d.total), inUnit(S.debtPaid(d)), inUnit(S.debtRemaining(d)), d.due ? jstr(d.due) : '', { settled: 'تسویه‌شده', overdue: 'معوق', pending: 'در انتظار' }[S.debtStatus(d)]]));
  const ins = [['نام', 'مبلغ هر قسط (' + u + ')', 'تعداد', 'پرداخت‌شده', 'مانده (' + u + ')', 'اولین سررسید (شمسی)']]; S.d.insts.forEach(i => ins.push([i.name, inUnit(i.amount), i.count, i.paid.length, inUnit((i.count - i.paid.length) * i.amount), jstr(i.first)]));
  const bud = [['دسته', 'دوره', 'سقف (' + u + ')', 'مصرف (' + u + ')', 'مانده (' + u + ')', 'درصد مصرف']]; S.d.budgets.forEach(b => { const s = S.budgetStatus(b); bud.push([b.cat ? S.catName(b.cat) : 'کل هزینه‌ها', BUDGET_PERIODS[b.period], inUnit(b.amount), inUnit(s.spent), inUnit(s.left), Math.round(s.pct * 10) / 10]); });
  const gl = [['هدف', 'مبلغ هدف (' + u + ')', 'پس‌انداز (' + u + ')', 'درصد', 'مهلت (شمسی)']]; S.d.goals.forEach(g => gl.push([g.title, inUnit(g.target), inUnit(S.goalSaved(g)), Math.round(S.goalSaved(g) / g.target * 1000) / 10, g.deadline ? jstr(g.deadline) : '']));
  const mt = [['ماه', 'درآمد (' + u + ')', 'هزینه (' + u + ')', 'خالص (' + u + ')']]; S.monthlyTable(12).forEach(m => { const p = J.parts(m.date, S.cal); mt.push([J.monthNames(S.cal)[p.m - 1] + ' ' + p.y, inUnit(m.income), inUnit(m.expense), inUnit(m.net)]); });
  return makeXlsx([{ name: 'تراکنش‌ها', rows: tx }, { name: 'حساب‌ها', rows: acc }, { name: 'بدهی و طلب', rows: dbt }, { name: 'اقساط', rows: ins }, { name: 'بودجه‌ها', rows: bud }, { name: 'اهداف', rows: gl }, { name: 'خلاصه ماهانه', rows: mt }]);
}
export function exportXlsx() {
  try { saveFile('simozar-' + J.today().replace(/-/g, '') + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buildWorkbook()); } catch (e) { toast('ساخت فایل Excel ناموفق بود: ' + e.message); }
}

// ===================== گزارش PDF (چاپ سیستم) =====================
export function buildPrintReport(from, to, title) {
  let root = document.getElementById('print-root'); if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  clear(root);
  const tot = S.totals(from, to), cf = S.cashflow(from, to), M = r => num(r) + ' ' + unit().label;
  const tbl = (head, rows) => h('table', null, h('tr', null, head.map(x => h('th', null, x))), rows.map(r => h('tr', null, r.map(c => h('td', null, c)))));
  root.appendChild(h('h1', null, 'گزارش مالی — سیم‌وزر'));
  root.appendChild(h('div', null, title + ' (' + dateStr(from) + ' تا ' + dateStr(to) + ') • تهیه‌شده در ' + dateStr(J.today())));
  root.appendChild(h('h2', null, 'خلاصه'));
  root.appendChild(h('div', null, h('span', { class: 'kpi' }, 'درآمد: ', h('b', null, M(tot.income))), h('span', { class: 'kpi' }, 'هزینه: ', h('b', null, M(tot.expense))), h('span', { class: 'kpi' }, 'خالص: ', h('b', null, M(tot.net))), tot.income ? h('span', { class: 'kpi' }, 'نرخ پس‌انداز: ', h('b', null, pctStr((tot.income - tot.expense) / tot.income * 100))) : null));
  root.appendChild(h('div', null, 'ورودی پول: ' + M(cf.in) + ' • خروجی پول: ' + M(cf.out)));
  root.appendChild(h('h2', null, 'موجودی حساب‌ها'));
  root.appendChild(tbl(['حساب', 'نوع', 'موجودی'], activeAccs().map(a => [a.name, (a.bank || ''), M(S.balance(a.id))]).concat([['مجموع', '', M(S.totalBalance())]])));
  const cats = S.byCategory(from, to, 'expense');
  if (cats.length) { root.appendChild(h('h2', null, 'هزینه به تفکیک دسته')); root.appendChild(tbl(['دسته', 'مبلغ', 'سهم'], cats.map(c => [S.catName(c.cat), M(c.amount), pctStr(c.amount / (tot.expense || 1) * 100)]))); }
  const top = S.query({ from, to, type: 'expense' }).filter(isOp).sort((a, b) => b.amount - a.amount).slice(0, 15);
  if (top.length) { root.appendChild(h('h2', null, 'بیشترین هزینه‌ها')); root.appendChild(tbl(['تاریخ', 'عنوان', 'دسته', 'مبلغ'], top.map(t => [dateShort(t.date), txTitle(t), S.catName(t.cat), M(t.amount)]))); }
  if (S.d.budgets.length) { root.appendChild(h('h2', null, 'بودجه‌ها')); root.appendChild(tbl(['بودجه', 'سقف', 'مصرف', 'درصد'], S.d.budgets.map(b => { const s = S.budgetStatus(b); return [(b.cat ? S.catName(b.cat) : 'کل') + ' (' + BUDGET_PERIODS[b.period] + ')', M(b.amount), M(s.spent), pctStr(s.pct)]; }))); }
  const open = S.d.debts.filter(d => S.debtRemaining(d) > 0);
  if (open.length) { root.appendChild(h('h2', null, 'بدهی و طلب باز')); root.appendChild(tbl(['نوع', 'نام', 'مانده', 'سررسید'], open.map(d => [d.kind === 'debt' ? 'بدهی' : 'طلب', d.party, M(S.debtRemaining(d)), d.due ? dateStr(d.due) : '—']))); }
  return root;
}
export function printReport(from, to, title) {
  buildPrintReport(from, to, title);
  const name = 'simozar-report';
  setTimeout(() => { try { if (window.AndroidBridge && window.AndroidBridge.printPage) window.AndroidBridge.printPage(name); else window.print(); } catch (e) { toast('چاپ/ذخیرهٔ PDF در این دستگاه ممکن نشد.'); } }, 150);
}
export function openExport() {
  let r = 'month'; const L = { week: 'هفته جاری', month: 'ماه جاری', '3m': 'سه ماه اخیر', '6m': 'شش ماه اخیر', year: 'سال جاری' };
  openSheet('خروجی گزارش', close => h('div', { class: 'vstack' },
    h('div', { class: 'card' }, h('h3', null, 'گزارش PDF'), h('div', { class: 'small muted', style: { marginBottom: '8px' } }, 'بازهٔ گزارش را انتخاب کنید؛ سپس در پنجرهٔ چاپ اندروید «ذخیره به‌صورت PDF» را بزنید.'), chips(RANGES, r, v => (r = v)),
      h('button', { class: 'btn block', style: { marginTop: '12px' }, onclick: () => { close(); const [f, t] = rangeOf(r); printReport(f, t, L[r]); } }, '📄 ساخت گزارش PDF')),
    h('div', { class: 'card' }, h('h3', null, 'Excel (.xlsx)'), h('div', { class: 'small muted', style: { marginBottom: '8px' } }, 'همهٔ تراکنش‌ها، حساب‌ها، بدهی/طلب، اقساط، بودجه‌ها، اهداف و خلاصهٔ ماهانه در یک فایل با چند برگه.'), h('button', { class: 'btn block', onclick: exportXlsx }, '📊 خروجی Excel'))));
}
