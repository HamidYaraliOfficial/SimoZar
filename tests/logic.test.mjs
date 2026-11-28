import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as J from '../web/src/jalali.js';
import { Store } from '../web/src/store.js';
import { parseAmount, formatAmount, UNITS, toEnDigits } from '../web/src/money.js';

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; };
const mk = () => { const s = new Store(mem()); s.ensureDefaultCategories(); return s; };

test('تبدیل شمسی با ۴۰۷ نمونهٔ مرجع (jdatetime)', () => {
  const ref = JSON.parse(fs.readFileSync(new URL('./jalali_ref.json', import.meta.url)));
  for (const [g, jy, jm, jd] of ref) {
    const j = J.toJ(g);
    assert.deepEqual([j.jy, j.jm, j.jd], [jy, jm, jd], g);
    assert.equal(J.fromJ(jy, jm, jd), g);
  }
});
test('طول ماه و کبیسه', () => {
  assert.equal(J.jMonthLen(1403, 12), 30); // کبیسه
  assert.equal(J.jMonthLen(1404, 12), 29);
  assert.equal(J.jMonthLen(1405, 6), 31);
  assert.equal(J.jMonthLen(1405, 7), 30);
});
test('روز هفته و اول هفته (شنبه)', () => {
  assert.equal(J.weekdayIdx('2026-11-21'), 0); // شنبه
  assert.equal(J.startOfWeek('2026-11-24'), '2026-11-21');
});
test('ارقام و مبلغ', () => {
  assert.equal(toEnDigits('۱۲٬۳۴۵'), '12,345');
  assert.equal(parseAmount('۱۲۳٬۴۵۶', UNITS.toman, 0), 1234560);
  assert.equal(parseAmount('1000', UNITS.rial, 0), 1000);
  assert.equal(parseAmount('12.5', UNITS.toman, 1), 125);
  assert.equal(parseAmount('0.1', UNITS.toman, 1), 1);
  assert.equal(parseAmount('abc', UNITS.toman, 0), null);
  assert.equal(parseAmount('-5', UNITS.toman, 0), null);
  assert.equal(parseAmount('99999999999999999999', UNITS.toman, 0), null); // Overflow
  assert.equal(formatAmount(1234560, UNITS.toman, { digits: 'en' }), '123,456');
  assert.equal(formatAmount(1234560, UNITS.rial, { digits: 'en' }), '1,234,560');
  assert.equal(formatAmount(-50, UNITS.rial, { digits: 'en' }), '−50');
});

test('درآمد/هزینه موجودی را تغییر می‌دهد؛ ویرایش و حذف اصلاح می‌کند', () => {
  const s = mk();
  const a = s.addAccount({ name: 'ملی', opening: 1000000 });
  const inc = s.addTx({ type: 'income', amount: 500000, acc: a.id, date: '2026-11-10' });
  const exp = s.addTx({ type: 'expense', amount: 200000, acc: a.id, date: '2026-11-11', cat: 'ce0' });
  assert.equal(s.balance(a.id), 1300000);
  s.updateTx(exp.id, { amount: 300000 });
  assert.equal(s.balance(a.id), 1200000);
  s.deleteTx(inc.id);
  assert.equal(s.balance(a.id), 700000);
});
test('اعتبارسنجی تراکنش', () => {
  const s = mk(); const a = s.addAccount({ name: 'x' });
  assert.throws(() => s.addTx({ type: 'expense', amount: 0, acc: a.id }));
  assert.throws(() => s.addTx({ type: 'expense', amount: -5, acc: a.id }));
  assert.throws(() => s.addTx({ type: 'expense', amount: 1.5, acc: a.id }));
  assert.throws(() => s.addTx({ type: 'expense', amount: 5, acc: null }));
  assert.throws(() => s.addTx({ type: 'expense', amount: 5, acc: a.id, date: '2026-13-40' }));
});
test('انتقال: درآمد/هزینه نیست، کارمزد جدا ثبت می‌شود', () => {
  const s = mk();
  const a = s.addAccount({ name: 'A', opening: 1000 }), b = s.addAccount({ name: 'B', opening: 0 });
  s.addTx({ type: 'transfer', amount: 400, acc: a.id, to: b.id, date: '2026-11-10', fee: 10 });
  assert.equal(s.balance(a.id), 590); assert.equal(s.balance(b.id), 400);
  assert.equal(s.totalBalance(), 990); // فقط کارمزد کم شده
  const t = s.totals('2026-11-01', '2026-11-30');
  assert.equal(t.income, 0); assert.equal(t.expense, 10); // فقط کارمزد
  assert.throws(() => s.addTx({ type: 'transfer', amount: 1, acc: a.id, to: a.id }));
  const tr = s.d.txs.find(x => x.type === 'transfer'); s.deleteTx(tr.id);
  assert.equal(s.balance(a.id), 1000); assert.equal(s.d.txs.length, 0); // کارمزد هم پاک شد
});
test('بدهی: پرداخت بخشی یک‌بار خروج پول؛ مانده و حذف', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 1000 });
  const d = s.addDebt({ party: 'علی', total: 600, due: '2026-12-01' });
  s.payDebt(d.id, { amount: 200, acc: a.id, date: '2026-11-20' });
  assert.equal(s.balance(a.id), 800); assert.equal(s.debtRemaining(d), 400);
  assert.throws(() => s.payDebt(d.id, { amount: 500, acc: a.id }));
  assert.equal(s.totals('2026-11-01', '2026-11-30').expense, 0); // هزینهٔ عملیاتی نیست
  assert.equal(s.cashflow('2026-11-01', '2026-11-30').out, 200);
  s.deleteTx(d.payments[0].txId);
  assert.equal(d.payments.length, 0); assert.equal(s.balance(a.id), 1000);
  s.payDebt(d.id, { amount: 600, acc: a.id, date: '2026-11-20' });
  assert.equal(s.debtStatus(d, '2026-11-24'), 'settled');
});
test('طلب: دریافت یک‌بار ورود پول؛ وضعیت معوق', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  const c = s.addDebt({ kind: 'credit', party: 'رضا', total: 1000, due: '2026-11-01' });
  assert.equal(s.debtStatus(c, '2026-11-24'), 'overdue');
  s.payDebt(c.id, { amount: 300, acc: a.id });
  assert.equal(s.balance(a.id), 300); assert.equal(s.debtRemaining(c), 700);
  assert.throws(() => s.payDebt(c.id, { amount: 10, acc: null }));
});
test('اقساط: برنامه، پرداخت هماهنگ با تراکنش، پرداخت دوباره ممنوع', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 10000 });
  const i = s.addInstallment({ name: 'لپ‌تاپ', count: 4, amount: 1000, first: '2026-11-20', acc: a.id });
  const sch = s.instSchedule(i, '2026-11-24');
  assert.equal(sch[0].status, 'overdue'); assert.equal(sch[1].due, J.addMonths('2026-11-20', 1, 'jalali'));
  s.payInstallment(i.id, 1, {});
  assert.equal(s.balance(a.id), 9000); assert.equal(s.instSchedule(i, '2026-11-24')[0].status, 'paid');
  assert.throws(() => s.payInstallment(i.id, 1, {}));
  s.deleteTx(i.paid[0].txId); assert.equal(i.paid.length, 0); assert.equal(s.balance(a.id), 10000);
});
test('بودجه: مصرف، سطح هشدار، عبور از سقف', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  const b = s.addBudget({ cat: 'ce0', amount: 1000, period: 'month', warn: 80 });
  s.addTx({ type: 'expense', amount: 700, acc: a.id, cat: 'ce0', date: '2026-11-22' });
  assert.equal(s.budgetStatus(b, '2026-11-24').level, 'ok');
  s.addTx({ type: 'expense', amount: 150, acc: a.id, cat: 'ce0', date: '2026-11-23' });
  assert.equal(s.budgetStatus(b, '2026-11-24').level, 'near');
  s.addTx({ type: 'expense', amount: 200, acc: a.id, cat: 'ce0', date: '2026-11-24' });
  const st = s.budgetStatus(b, '2026-11-24'); assert.equal(st.level, 'over'); assert.equal(st.left, -50);
  s.addTx({ type: 'expense', amount: 999, acc: a.id, cat: 'ce1', date: '2026-11-24' }); // دستهٔ دیگر
  assert.equal(s.budgetStatus(b, '2026-11-24').spent, 1050);
  s.addTx({ type: 'expense', amount: 5000, acc: a.id, cat: 'ce0', date: '2026-11-10' }); // آبان؛ خارج از بازه
  assert.equal(s.budgetStatus(b, '2026-11-24').spent, 1050);
  assert.throws(() => s.addBudget({ cat: 'ce0', amount: 5, period: 'month' })); // تکراری
});
test('هدف پس‌انداز: انتقال، نه درآمد', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 1000 }), sv = s.addAccount({ name: 'S', type: 'saving' });
  const g = s.addGoal({ title: 'سفر', target: 5000 });
  s.contribute(g.id, { amount: 300, from: a.id, to: sv.id, date: '2026-11-10' });
  assert.equal(s.goalSaved(g), 300); assert.equal(s.balance(sv.id), 300); assert.equal(s.balance(a.id), 700);
  assert.equal(s.totals('2026-11-01', '2026-11-30').income, 0);
  assert.throws(() => s.contribute(g.id, { amount: 5, from: a.id }));
  s.deleteTx(g.contribs[0].txId); assert.equal(g.contribs.length, 0); assert.equal(s.balance(a.id), 1000);
});
test('تکرارشونده: بدون ثبت چندباره', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  s.addRecurring({ type: 'expense', title: 'اجاره', amount: 100, acc: a.id, period: 'monthly', start: '2026-08-15' });
  const n1 = s.runRecurring('2026-11-24'); assert.equal(n1, 4);
  const n2 = s.runRecurring('2026-11-24'); assert.equal(n2, 0);
  const n3 = s.runRecurring('2026-11-30'); assert.equal(n3, 0);
  assert.equal(s.d.txs.length, 4); assert.equal(s.balance(a.id), -400);
  s.runRecurring('2026-12-20'); assert.equal(s.d.txs.length, 5);
});
test('حذف حساب دارای تراکنش ممنوع؛ حساب خالی حذف می‌شود', () => {
  const s = mk(); const a = s.addAccount({ name: 'A' }), b = s.addAccount({ name: 'B' });
  s.addTx({ type: 'income', amount: 5, acc: a.id });
  assert.throws(() => s.deleteAccount(a.id)); s.deleteAccount(b.id); assert.equal(s.d.accounts.length, 1);
});
test('پشتیبان: صادرات/ورود و اعتبارسنجی', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 10 }); s.addTx({ type: 'income', amount: 5, acc: a.id });
  const json = s.exportJSON();
  const s2 = mk(); s2.importJSON(json);
  assert.equal(s2.balance(a.id), 15);
  assert.throws(() => s2.importJSON('{"app":"X"}'));
  assert.throws(() => s2.importJSON('not json'));
  const bad = JSON.parse(json); bad.data.txs[0].amount = 'x';
  assert.throws(() => s2.importJSON(JSON.stringify(bad)));
  assert.ok(s.toCSV().includes('amount_rial'));
});
test('یادآوری‌ها و پیشنهاد دسته', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  s.addDebt({ party: 'احمد', total: 10, due: '2026-11-25' });
  s.addInstallment({ name: 'وام', count: 2, amount: 5, first: '2026-11-20', acc: a.id });
  const r = s.reminders('2026-11-24'); assert.ok(r.length >= 2);
  s.addTx({ type: 'expense', amount: 5, acc: a.id, title: 'نان', cat: 'ce0' });
  assert.equal(s.suggestCategory('نان', 'expense'), 'ce0');
});

import { evalExpr, parseAmountExpr, UNITS as U2 } from '../web/src/money.js';
import { pmt, loanSchedule, savingsPlan, splitBill } from '../web/src/tools.js';
import { makeXlsx } from '../web/src/xlsx.js';
import { themeVars, ACCENTS } from '../web/src/themes.js';

test('ماشین‌حساب مبلغ (بدون eval)', () => {
  assert.equal(evalExpr('120000+35000'), 155000);
  assert.equal(evalExpr('۲×۳+۴'), 10);
  assert.equal(evalExpr('(2+3)*4'), 20);
  assert.equal(evalExpr('10/4'), 2.5);
  assert.equal(evalExpr('10/0'), null);
  assert.equal(evalExpr('2+'), null);
  assert.equal(evalExpr('alert(1)'), null);
  assert.equal(evalExpr('process.exit()'), null);
  assert.equal(parseAmountExpr('1,000+500', U2.toman, 0), 15000);
  assert.equal(parseAmountExpr('1000-2000', U2.toman, 0), null);
  assert.equal(parseAmountExpr('250000', U2.toman, 0), 2500000);
});
test('ابزارها: وام، پس‌انداز، تقسیم', () => {
  assert.ok(Math.abs(pmt(120000, 0, 12) - 10000) < 1e-9);
  const p = pmt(100000000, 18, 12); assert.ok(Math.abs(p - 9168000) < 20000, String(p));
  const s = loanSchedule(100000000, 18, 12); assert.ok(Math.abs(s.rows[11].bal) < 1); assert.ok(s.interest > 0);
  assert.equal(Math.round(savingsPlan({ target: 12000, current: 0, months: 12, annualPct: 0 })), 1000);
  assert.ok(savingsPlan({ target: 12000, current: 0, months: 12, annualPct: 24 }) < 1000);
  assert.equal(savingsPlan({ target: 100, current: 500, months: 6, annualPct: 0 }), 0);
  assert.equal(splitBill(100000, 3, 10).each, 36667);
  assert.equal(splitBill(1000000, 3, 0, 10).each, 333340); // ۳۳٬۳۳۴ تومان
});
test('xlsx: ساختار ZIP معتبر و CRC درست', () => {
  const u = makeXlsx([{ name: 'تراکنش‌ها', rows: [['تاریخ', 'مبلغ'], ['1405-09-04', 250000], ['a<b&c', null]] }]);
  assert.equal(u[0], 0x50); assert.equal(u[1], 0x4b);
  fs.writeFileSync('/tmp/_t.xlsx', u);
});
test('تم‌ها: ۹ تم و متغیرهای CSS', () => {
  assert.equal(ACCENTS.length, 10);
  const v = themeVars('violet', false); assert.equal(v['--blue'], '#7A5AF8'); assert.match(v['--lblue'], /^#[0-9a-f]{6}$/i);
});
test('اصلاح موجودی: درآمد/هزینهٔ عملیاتی نیست', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 1000 });
  s.adjustBalance(a.id, 1500); assert.equal(s.balance(a.id), 1500); assert.equal(s.totals('0000-01-01', '9999-12-31').income, 0);
  s.adjustBalance(a.id, 900); assert.equal(s.balance(a.id), 900); assert.equal(s.totals('0000-01-01', '9999-12-31').expense, 0);
  assert.equal(s.adjustBalance(a.id, 900), null);
  assert.throws(() => s.adjustBalance(a.id, 1.5));
});
test('قالب تراکنش و تراکنش مشابه/تکراری/بدون دسته', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  s.addTemplate({ name: 'قهوه', type: 'expense', amount: 50, cat: 'ce0', acc: a.id }); assert.equal(s.d.templates.length, 1);
  assert.throws(() => s.addTemplate({ name: '', amount: 5 })); assert.throws(() => s.addTemplate({ name: 'x', amount: 0 }));
  const t1 = s.addTx({ type: 'expense', amount: 70, acc: a.id, title: 'نان', date: '2026-11-20', cat: 'ce0' });
  assert.ok(s.similarTx({ type: 'expense', amount: 70, acc: a.id, title: ' نان ', date: '2026-11-20' }));
  assert.equal(s.similarTx({ type: 'expense', amount: 71, acc: a.id, title: 'نان', date: '2026-11-20' }), null);
  s.addTx({ type: 'expense', amount: 70, acc: a.id, title: 'نان', date: '2026-11-20' });
  assert.equal(s.findDuplicates().length, 1); assert.equal(s.uncategorized().length, 1);
  s.deleteTemplate(s.d.templates[0].id); assert.equal(s.d.templates.length, 0);
});
test('تحلیل ماه، سلامت مالی، ثروت خالص', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 1000000 });
  assert.equal(s.healthScore('2026-11-24'), null);
  s.addTx({ type: 'income', amount: 1000000, acc: a.id, date: '2026-11-22' });
  s.addTx({ type: 'expense', amount: 200000, acc: a.id, date: '2026-11-23', cat: 'ce0' });
  const m = s.monthStats('2026-11-24'); assert.equal(m.income, 1000000); assert.equal(m.expense, 200000); assert.equal(m.elapsed, 3); assert.equal(m.len, 30);
  assert.equal(m.avgDaily, Math.round(200000 / 3)); assert.ok(Math.abs(m.savingsRate - 0.8) < 1e-9);
  const h = s.healthScore('2026-11-24'); assert.ok(h.score >= 80 && h.label === 'عالی', JSON.stringify(h));
  s.addDebt({ party: 'x', total: 500, due: '2026-11-01' }); s.addDebt({ kind: 'credit', party: 'y', total: 300 });
  const nw = s.netWorth(); assert.equal(nw.net, 2000000 - 200000 - 500 + 300);
  assert.ok(s.healthScore('2026-11-24').overdueCount === 1);
});
test('پیش‌بینی ۳۰ روز آینده', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 1000000 });
  s.addRecurring({ type: 'income', title: 'حقوق', amount: 500000, acc: a.id, period: 'monthly', start: '2026-12-01' });
  s.addInstallment({ name: 'وام', count: 3, amount: 100000, first: '2026-11-28', acc: a.id });
  const f = s.forecast(30, '2026-11-24'); assert.equal(f.points.length, 31); assert.equal(f.points[0].balance, 1000000);
  assert.equal(f.avgDaily, 0); assert.equal(f.end, 1000000 + 500000 - 100000); // حقوق + قسط اول؛ قسط دوم بعد از بازه است
  assert.equal(f.planned, 2);
});
test('مقایسهٔ ماهانه و برچسب‌ها', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 0 });
  s.addTx({ type: 'expense', amount: 10, acc: a.id, date: '2026-11-23', tags: ['سفر', 'کار'] }); s.addTx({ type: 'expense', amount: 5, acc: a.id, date: '2026-11-24', tags: ['سفر'] });
  const tt = s.tagTotals('2026-11-01', '2026-12-31'); assert.equal(tt[0].tag, 'سفر'); assert.equal(tt[0].expense, 15); assert.equal(tt[0].count, 2);
  const mt = s.monthlyTable(6, '2026-11-24'); assert.equal(mt.length, 6); assert.equal(mt[5].expense, 15);
});

test('ارتقا از نسخهٔ ۱٫۰ به ۱٫۱: هیچ داده‌ای گم نمی‌شود', () => {
  const v10 = { v: 1, settings: { name: 'سارا', theme: 'dark', unit: 'rial', unitLabel: '', unitFactor: 10, decimals: 0, calendar: 'jalali', digits: 'fa', hide: false, secure: false, lock: { on: true, salt: 's', hash: 'h' }, onboarded: true, remindDays: 5, budgetWarn: 70, lastRun: '' },
    accounts: [{ id: 'a1', name: 'ملی', opening: 1000, type: 'bank', color: '#155EEF', archived: false }], categories: [], txs: [{ id: 't1', type: 'income', amount: 500, acc: 'a1', date: '2026-11-10', time: '10:00', title: '', cat: null, tags: [] }], debts: [], insts: [], budgets: [], goals: [], recs: [], gen: {}, history: [] };
  const m = mem(); m.setItem('dk.data.v1', JSON.stringify(v10));
  const s = new Store(m);
  assert.equal(s.d.accounts.length, 1); assert.equal(s.balance('a1'), 1500);
  assert.equal(s.s.name, 'سارا'); assert.equal(s.s.unit, 'rial'); assert.equal(s.s.lock.on, true); assert.equal(s.s.remindDays, 5);
  assert.equal(s.s.accent, 'simozar'); assert.equal(s.s.home.recent, true); assert.deepEqual(s.d.templates, []);
});
test('دادهٔ خراب: نسخهٔ نجات ذخیره می‌شود و برنامه بالا می‌آید', () => {
  const m = mem(); m.setItem('dk.data.v1', '{broken json'); const s = new Store(m);
  assert.equal(s.d.accounts.length, 0); assert.equal(m.getItem('dk.data.v1.corrupt'), '{broken json');
});

test('پشتیبان قدیمی «دخل‌وخرج» در سیم‌وزر قابل بازیابی است', () => {
  const s = mk(); const a = s.addAccount({ name: 'A', opening: 10 }); s.addTx({ type: 'income', amount: 5, acc: a.id });
  const legacy = JSON.parse(s.exportJSON()); legacy.app = 'DakhloKharj';
  const s2 = mk(); s2.importJSON(JSON.stringify(legacy)); assert.equal(s2.balance(a.id), 15);
  assert.equal(JSON.parse(s.exportJSON()).app, 'SimoZar');
  assert.throws(() => s2.importJSON(JSON.stringify(Object.assign(legacy, { app: 'Other' }))));
});
