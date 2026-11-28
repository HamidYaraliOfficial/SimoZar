// داده‌ی نمونهٔ «خیالی» فقط برای ساخت تصاویر استوری (نه برای نسخهٔ نهایی). خروجی: build/demo-data.json
import fs from 'node:fs';
import { Store } from '../web/src/store.js';
import * as J from '../web/src/jalali.js';
const mem = {}; const st = { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; } };
const s = new Store(st); s.ensureDefaultCategories();
const T = n => n * 10; // تومان → ریال
const today = J.today(), cal = 'jalali';
const [mf] = J.monthRange(today, cal);
const dayIn = (monthsAgo, d) => { const base = J.monthRange(J.addMonths(today, -monthsAgo, cal), cal)[0]; const x = J.addDays(base, d - 1); return monthsAgo === 0 && x > today ? today : x; };
const A = s.addAccount({ name: 'بانک ملی', bank: 'ملی', type: 'bank', opening: T(12000000), color: '#155EEF', last4: '4821' });
const B = s.addAccount({ name: 'کارت پاسارگاد', bank: 'پاسارگاد', type: 'card', opening: T(30000000), color: '#7A5AF8', last4: '9034' });
const C = s.addAccount({ name: 'پول نقد', type: 'cash', opening: T(9000000), color: '#12B76A' });
const D = s.addAccount({ name: 'پس‌انداز', type: 'saving', opening: 0, color: '#F79009' });
const ex = (m, d, cat, amount, title, acc) => s.addTxNoCommit({ type: 'expense', amount: T(amount), cat, acc: (acc || A).id, date: dayIn(m, d), time: '1' + (d % 9) + ':30', title });
const inc = (m, d, cat, amount, title) => s.addTxNoCommit({ type: 'income', amount: T(amount), cat, acc: A.id, date: dayIn(m, d), time: '09:00', title });
for (let m = 5; m >= 0; m--) {
  const k = 1 + (5 - m) * 0.06;
  inc(m, 1, 'ci0', Math.round(25000000 + (5 - m) * 500000), 'حقوق'); if (m % 2 === 0) inc(m, 12, 'ci1', 3500000, 'پروژهٔ آزاد');
  ex(m, 2, 'ce2', 8000000, 'اجارهٔ خانه'); ex(m, 4, 'ce3', Math.round(950000 * k), 'قبض برق و گاز'); ex(m, 5, 'ce0', Math.round(1400000 * k), 'خرید هفتگی', B);
  ex(m, 8, 'ce4', 420000, 'اسنپ و مترو'); ex(m, 9, 'ce5', 600000, 'بنزین'); ex(m, 11, 'ce10', Math.round(900000 * k), 'سینما و کافه', C);
  ex(m, 13, 'ce0', Math.round(1200000 * k), 'میوه و سبزی', B); ex(m, 15, 'ce9', Math.round(2100000 * (m === 0 ? 1.2 : 1)), 'خرید لباس'); ex(m, 17, 'ce6', 750000, 'ویزیت پزشک'); ex(m, 20, 'ce11', 1200000, 'دورهٔ زبان');
  ex(m, 22, 'ce0', Math.round(1100000 * k), 'خرید هفتگی', B); ex(m, 24, 'ce16', 280000, 'اشتراک موسیقی و فیلم'); ex(m, 26, 'ce4', 380000, 'تاکسی');
}
s.addTxNoCommit({ type: 'transfer', amount: T(2000000), acc: A.id, to: D.id, date: dayIn(0, 3), title: 'انتقال به پس‌انداز', time: '10:10' });
ex(0, 3, 'ce0', 185000, 'ناهار با دوستان', C); ex(0, 2, 'ce0', 96000, 'نان و لبنیات', C);
const d1 = s.addDebt({ kind: 'debt', party: 'آقای احمدی', total: T(6000000), due: J.addDays(today, 12), created: dayIn(1, 10) });
const d2 = s.addDebt({ kind: 'credit', party: 'خانم کریمی', total: T(4000000), due: J.addDays(today, -4), created: dayIn(2, 5), note: 'قرض‌الحسنه' });
const d3 = s.addDebt({ kind: 'credit', party: 'برادر', total: T(2500000), due: J.addDays(today, 25), created: dayIn(0, 1) });
s.commit(); s.payDebt(d1.id, { amount: T(2000000), acc: A.id, date: dayIn(0, 1) }); s.payDebt(d2.id, { amount: T(1000000), acc: A.id, date: dayIn(1, 15) });
const inst = s.addInstallment({ name: 'وام خودرو', count: 12, amount: T(2500000), first: dayIn(3, 25), acc: A.id });
const inst2 = s.addInstallment({ name: 'خرید اقساطی لپ‌تاپ', count: 6, amount: T(1800000), first: J.addDays(today, 4), acc: B.id });
for (let n = 1; n <= 3; n++) s.payInstallment(inst.id, n, { acc: A.id, date: s.instDue(inst, n) });
const g1 = s.addGoal({ title: 'سفر شمال', target: T(20000000), deadline: J.addMonths(today, 4, cal) });
const g2 = s.addGoal({ title: 'صندوق اضطراری', target: T(50000000) });
s.contribute(g1.id, { amount: T(3000000), from: A.id, to: D.id, date: dayIn(2, 8) }); s.contribute(g1.id, { amount: T(2500000), from: A.id, to: D.id, date: dayIn(1, 8) }); s.contribute(g1.id, { amount: T(4000000), from: A.id, to: D.id, date: dayIn(0, 2) });
s.contribute(g2.id, { amount: T(9000000), date: dayIn(1, 20) });
[['ce0', 6000000, 'month'], ['ce4', 2500000, 'month'], ['ce10', 1500000, 'month'], ['ce9', 2000000, 'month'], ['ce2', 9000000, 'month']].forEach(b => s.addBudget({ cat: b[0], amount: T(b[1]), period: b[2], warn: 80 }));
s.s.onboarded = true; s.s.lastBackup = today; s.commit();
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/demo-data.json', JSON.stringify(s.d));
console.log('demo ok: txs', s.d.txs.length, 'accounts', s.d.accounts.length);
